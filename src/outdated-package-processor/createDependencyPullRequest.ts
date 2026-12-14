import type { OutdatedPackage } from '../core/OutdatedPackage.js'
import type { OutdatedPackageResult } from '../core/OutdatedPackageResult.js'
import { renderUpdateTemplate } from '../core/renderUpdateTemplate.js'
import type { Git } from '../git/Git.js'
import type { CreatedPullRequest } from '../github/GitHub.js'
import type { CreatePullRequestParams } from '../github/pull-request/creator/createPullRequest.js'
import { logger } from '../logger/logger.js'
import type { PackageManager } from '../package-manager/PackageManager.js'
import { tryUpdateDependency } from './tryUpdateDependency.js'

/** The dependencies needed to open a pull request for a package update. */
export interface CreateDependencyPullRequestDependencies {
  git: Git
  packageManager: PackageManager
  createPullRequest: (params: CreatePullRequestParams) => Promise<CreatedPullRequest>
  commitMessageTemplate: string
  updateDependency: (outdatedPackage: OutdatedPackage) => Promise<void>
}

/**
 * Updates the dependency, commits the package files, and opens a pull request from a temporary local branch.
 * @remarks After creating the local branch, attempts to restore the original checkout even if the update fails.
 * @param dependencies - The package manager, Git, and pull request operations.
 * @param outdatedPackage - The dependency update to apply.
 * @param branchName - The branch name to create locally and push to origin.
 * @param afterCreate - Work to perform after opening the pull request and before branch cleanup.
 * @returns The result of opening the pull request or a failure while updating the dependency.
 */
export const createDependencyPullRequest = async (
  dependencies: CreateDependencyPullRequestDependencies,
  outdatedPackage: OutdatedPackage,
  branchName: string,
  afterCreate?: () => Promise<void>
): Promise<OutdatedPackageResult> => {
  const { git, packageManager, createPullRequest, commitMessageTemplate, updateDependency } = dependencies
  const files = [packageManager.packageFile, packageManager.lockFile]
  await git.createBranch(branchName)
  logger.info(`${branchName} branch has created.`)

  try {
    const failure = await tryUpdateDependency(updateDependency, outdatedPackage)
    if (failure !== undefined) {
      return failure
    }

    logger.info(`${outdatedPackage.name} has updated from v${outdatedPackage.currentVersion.version} to v${outdatedPackage.newVersion.version}`)
    await git.add(...files)
    const message = renderUpdateTemplate(commitMessageTemplate, outdatedPackage)
    logger.trace(`message=${message}`)
    await git.commit(message)
    await git.push(branchName)
    const pullRequest = await createPullRequest({ outdatedPackage, branchName })
    logger.trace(`pullRequest=${JSON.stringify(pullRequest)}`)
    logger.info(`Pull request for ${outdatedPackage.name} has created. ${pullRequest.html_url}`)
    await afterCreate?.()
    return { status: 'created', outdatedPackage }
  } finally {
    await git.restore(...files)
    await git.switch('-')
    await git.removeBranch(branchName)
    logger.info(`${branchName} branch has removed.`)
  }
}
