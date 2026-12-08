import type { OutdatedPackage } from '../core/OutdatedPackage.js'
import type { OutdatedPackageResult } from '../core/OutdatedPackageResult.js'
import type { PackageUpdater } from '../core/PackageUpdater.js'
import type { CommitMessageCreator } from '../git/CommitMessageCreator.js'
import type { Git } from '../git/Git.js'
import { GitTransaction } from '../git/GitTransaction.js'
import type { PullRequestCreator } from '../github/pull-request/creator/PullRequestCreator.js'
import { logger } from '../logger/logger.js'
import type { PackageManager } from '../package-manager/PackageManager.js'

/** The dependencies needed to open a pull request for a package update. */
export interface CreateDependencyPullRequestDependencies {
  git: Git
  packageManager: PackageManager
  pullRequestCreator: PullRequestCreator
  commitMessageCreator: CommitMessageCreator
  packageUpdater: PackageUpdater
}

/**
 * Updates the dependency, commits the package files, and opens a pull request from a temporary local branch.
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
  const { git, packageManager, pullRequestCreator, commitMessageCreator, packageUpdater } = dependencies
  const files = [packageManager.packageFile, packageManager.lockFile]
  const transaction = new GitTransaction({ git, branchName, files })
  return await transaction.run<OutdatedPackageResult>(async ({ git, branchName, files }) => {
    try {
      await packageUpdater.update(outdatedPackage)
    } catch (error) {
      logger.error(error)
      return { status: 'failed', outdatedPackage, error }
    }

    logger.info(`${outdatedPackage.name} has updated from v${outdatedPackage.currentVersion.version} to v${outdatedPackage.newVersion.version}`)
    await git.add(...files)
    const message = commitMessageCreator.create(outdatedPackage)
    logger.trace(`message=${message}`)
    await git.commit(message)
    await git.push(branchName)
    const pullRequest = await pullRequestCreator.create({ outdatedPackage, branchName })
    logger.trace(`pullRequest=${JSON.stringify(pullRequest)}`)
    logger.info(`Pull request for ${outdatedPackage.name} has created. ${pullRequest.html_url}`)
    await afterCreate?.()
    return { status: 'created', outdatedPackage }
  })
}
