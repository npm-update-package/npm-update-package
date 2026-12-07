import { randomUUID } from 'node:crypto'
import type { OutdatedPackage } from '../../core/OutdatedPackage.js'
import type { OutdatedPackageResult } from '../../core/OutdatedPackageResult.js'
import type { PackageUpdater } from '../../core/PackageUpdater.js'
import type { CommitMessageCreator } from '../../git/CommitMessageCreator.js'
import type { Git } from '../../git/Git.js'
import { GitTransaction } from '../../git/GitTransaction.js'
import type { PullRequestCreator } from '../../github/pull-request/creator/PullRequestCreator.js'
import { logger } from '../../logger/logger.js'
import type { PackageManager } from '../../package-manager/PackageManager.js'

export interface CreateDependencyPullRequestDependencies {
  git: Git
  packageManager: PackageManager
  pullRequestCreator: PullRequestCreator
  commitMessageCreator: CommitMessageCreator
  packageUpdater: PackageUpdater
}

/**
 * Updates dependency files, pushes the commit, and opens a pull request.
 * @param dependencies - The Git, package manager, and pull request operations.
 * @param outdatedPackage - The dependency update used to create the pull request.
 * @param branchName - The destination branch on origin.
 * @param seriesBase - The verified base commit for a series branch. Omit for a version-specific branch.
 * @returns The created result or the failure to update the dependency files.
 */
export const createDependencyPullRequest = async (
  dependencies: CreateDependencyPullRequestDependencies,
  outdatedPackage: OutdatedPackage,
  branchName: string,
  seriesBase?: string
): Promise<OutdatedPackageResult> => {
  const { git, packageManager, pullRequestCreator, commitMessageCreator, packageUpdater } = dependencies
  const files = [packageManager.packageFile, packageManager.lockFile]
  const isSeriesBranch = seriesBase !== undefined
  const transaction = new GitTransaction({
    git,
    branchName: isSeriesBranch ? `npm-update-package-work/${randomUUID()}` : branchName,
    files,
    ...(isSeriesBranch && { startCommit: seriesBase })
  })
  return await transaction.run<OutdatedPackageResult>(async ({ branchName: localBranch }) => {
    try {
      if (isSeriesBranch) {
        await packageUpdater.update(outdatedPackage, true)
      } else {
        await packageUpdater.update(outdatedPackage)
      }
    } catch (error) {
      logger.error(error)
      return { status: 'failed', outdatedPackage, error }
    }

    logger.info(`${outdatedPackage.name} has updated from v${outdatedPackage.currentVersion.version} to v${outdatedPackage.newVersion.version}`)
    await git.add(...files)
    const message = commitMessageCreator.create(outdatedPackage)
    logger.trace(`message=${message}`)
    await git.commit(message)
    const headSha = isSeriesBranch ? await git.getRevision() : undefined
    if (isSeriesBranch) {
      await git.pushToBranch(localBranch, branchName)
    } else {
      await git.push(localBranch)
    }
    const pullRequest = await pullRequestCreator.create({
      outdatedPackage,
      branchName,
      ...(headSha !== undefined && { headSha })
    })
    logger.trace(`pullRequest=${JSON.stringify(pullRequest)}`)
    logger.info(`Pull request for ${outdatedPackage.name} has created. ${pullRequest.html_url}`)
    return { status: 'created', outdatedPackage }
  })
}
