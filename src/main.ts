import { groupOutdatedPackages } from './core/groupOutdatedPackages.js'
import { processPackageUpdates } from './core/processPackageUpdates.js'
import { updatePackage } from './core/updatePackage.js'
import { Git } from './git/Git.js'
import { parseGitRepository } from './git/parseGitRepository.js'
import { initializeGitConfig } from './git/initializeGitConfig.js'
import { createGitHub } from './github/createGitHub.js'
import { ensureLabel } from './github/label/creator/ensureLabel.js'
import { closePullRequests } from './github/pull-request/closer/closePullRequests.js'
import { createPullRequest } from './github/pull-request/creator/createPullRequest.js'
import { logger } from './logger/logger.js'
import { applyPackageGroup } from './npm-check-updates/applyPackageGroup.js'
import { applyUpdate } from './npm-check-updates/applyUpdate.js'
import { checkForUpdates } from './npm-check-updates/checkForUpdates.js'
import { compilePackageVersionRules } from './npm-check-updates/compilePackageVersionRules.js'
import { findPackageVersionRule } from './npm-check-updates/findPackageVersionRule.js'
import { compilePackageGroupRules } from './options/compilePackageGroupRules.js'
import type { Options } from './options/Options.js'
import { processOutdatedGroup } from './outdated-package-processor/processOutdatedGroup.js'
import {
  processOutdatedPackage,
  type ProcessOutdatedPackageDependencies
} from './outdated-package-processor/processOutdatedPackage.js'
import { Npm } from './package-manager/npm/Npm.js'

export const main = async (options: Options): Promise<void> => {
  logger.debug(`options=${JSON.stringify({
    ...options,
    githubToken: options.githubToken === '' ? '' : '***'
  })}`)

  const configuredRules = options.packageRules ?? []
  const packageRules = compilePackageVersionRules(configuredRules)
  const outdatedPackages = await checkForUpdates(options, packageRules)
  logger.debug(`outdatedPackages=${JSON.stringify(outdatedPackages)}`)

  if (outdatedPackages.length === 0) {
    logger.info('All packages are up-to-date.')
    return
  }

  logger.info(`There are ${outdatedPackages.length} outdated packages.`)

  const packageManager = new Npm()
  const git = new Git()
  const remoteUrl = await git.getRemoteUrl()
  const gitRepo = parseGitRepository(remoteUrl)
  logger.debug(`gitRepo=${JSON.stringify(gitRepo)}`)

  if (gitRepo === undefined) {
    throw new Error(`Failed to parse remote url. URL=${remoteUrl}`)
  }

  const github = createGitHub({
    host: gitRepo.url.host,
    token: options.githubToken
  })
  const githubRepo = await github.fetchRepository({
    owner: gitRepo.owner,
    repo: gitRepo.name
  })
  logger.debug(`githubRepo=${JSON.stringify(githubRepo)}`)

  const branches = await github.fetchBranches({
    owner: gitRepo.owner,
    repo: gitRepo.name
  })
  logger.debug(`branches=${JSON.stringify(branches)}`)

  const pullRequests = await github.fetchPullRequests({
    owner: gitRepo.owner,
    repo: gitRepo.name
  })
  logger.debug(`pullRequests=${JSON.stringify(pullRequests)}`)

  await ensureLabel(github, gitRepo, {
    name: 'npm-update-package',
    description: 'Created by npm-update-package',
    color: 'A00F21'
  })

  const dependencies: ProcessOutdatedPackageDependencies = {
    git,
    packageManager,
    createPullRequest: async params => await createPullRequest(
      { options, github, gitRepo, baseBranch: githubRepo.default_branch, packageManager },
      params
    ),
    branches,
    commitMessageTemplate: options.commitMessage,
    pullRequests,
    closePullRequests: async outdatedPullRequests => await closePullRequests(github, outdatedPullRequests),
    updateDependency: async outdatedPackage => {
      await updatePackage(
        outdatedPackage,
        async (candidate, rule) => await applyUpdate(candidate, options.dependencyTypes, rule),
        packageManager,
        findPackageVersionRule(packageRules, outdatedPackage.name)
      )
    }
  }
  await initializeGitConfig(git, options)
  const groups = compilePackageGroupRules(configuredRules)
  const createdBranches = new Set<string>()
  const results = await processPackageUpdates(
    groupOutdatedPackages(outdatedPackages, groups),
    async outdatedPackage => await processOutdatedPackage(outdatedPackage, options.outdatedPrStrategy, dependencies, createdBranches),
    async group => await processOutdatedGroup(group, options.outdatedPrStrategy, dependencies, async () => {
      await applyPackageGroup(group, options.dependencyTypes, packageManager.packageFile, packageManager.lockFile)
    }, createdBranches)
  )
  logger.debug(`results=${JSON.stringify(results)}`)

  const succeededResults = results.filter(({ status }) => status !== 'failed')
  logger.debug(`succeededResults=${JSON.stringify(succeededResults)}`)

  const createdPackages = succeededResults
    .filter(({ status }) => status === 'created')
    .map(({ outdatedPackage }) => outdatedPackage)
  logger.debug(`createdPackages=${JSON.stringify(createdPackages)}`)

  const skippedPackages = succeededResults
    .filter(({ status }) => status === 'skipped')
    .map(({ outdatedPackage }) => outdatedPackage)
  logger.debug(`skippedPackages=${JSON.stringify(skippedPackages)}`)

  const failedResults = results.filter(({ status }) => status === 'failed')
  logger.debug(`failedResults=${JSON.stringify(failedResults)}`)

  const failedPackages = failedResults.map(({ outdatedPackage }) => outdatedPackage)
  logger.debug(`failedPackages=${JSON.stringify(failedPackages)}`)

  // TODO: Show as table
  logger.info(`Processed ${results.length} packages:
- ${createdPackages.length} packages: created (${createdPackages.map(({ name }) => name).join(',')})
- ${skippedPackages.length} packages: skipped: (${skippedPackages.map(({ name }) => name).join(',')})
- ${failedPackages.length} packages: failed: (${failedPackages.map(({ name }) => name).join(',')})`)

  if (options.ignorePackages !== undefined) {
    logger.info(`Ignored ${options.ignorePackages.length} packages: ${options.ignorePackages.join(',')}`)
  }
}
