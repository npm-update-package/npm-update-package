import { groupOutdatedPackages } from './core/groupOutdatedPackages.js'
import { processPackageUpdates } from './core/processPackageUpdates.js'
import { updatePackage } from './core/updatePackage.js'
import { Git } from './git/Git.js'
import { parseGitRepository } from './git/parseGitRepository.js'
import { createGitHub } from './github/createGitHub.js'
import { ensureLabel } from './github/label/creator/ensureLabel.js'
import { defaultLabel } from './github/label/defaultLabel.js'
import { closePullRequests } from './github/pull-request/closer/closePullRequests.js'
import { createPullRequest } from './github/pull-request/creator/createPullRequest.js'
import { identifyUpdatePullRequests } from './github/pull-request/finder/identifyUpdatePullRequests.js'
import { logger } from './logger/logger.js'
import { alignNodeTypes } from './npm-check-updates/alignNodeTypes.js'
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
import { formatResults } from './terminal/formatResults.js'

export const main = async (input: Options): Promise<void> => {
  const options = await alignNodeTypes(input)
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
  const git = new Git(options)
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

  if (options.labels.includes(defaultLabel.name)) {
    await ensureLabel(github, gitRepo, defaultLabel)
  }

  const baseBranch = githubRepo.default_branch
  const targetPullRequests = pullRequests.filter(({ base }) => base.ref === baseBranch)
  const dependencies: ProcessOutdatedPackageDependencies = {
    git,
    packageManager,
    createPullRequest: async params => await createPullRequest(
      { options, github, gitRepo, baseBranch, packageManager },
      params
    ),
    branches,
    pullRequests: identifyUpdatePullRequests(targetPullRequests),
    closePullRequests: async outdatedPullRequests => await closePullRequests(github, outdatedPullRequests, pullRequests),
    updateDependency: async outdatedPackage => {
      await updatePackage(
        outdatedPackage,
        async (candidate, rule) => await applyUpdate(candidate, options.dependencyTypes, rule),
        packageManager,
        findPackageVersionRule(packageRules, outdatedPackage.name)
      )
    }
  }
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

  logger.info(formatResults(results))

  if (options.ignoreDeps !== undefined && options.ignoreDeps.length > 0) {
    logger.info(`Ignored ${options.ignoreDeps.length} packages: ${options.ignoreDeps.join(',')}`)
  }
}
