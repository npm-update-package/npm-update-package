import type { OutdatedPackage } from '../core/OutdatedPackage.js'
import type { OutdatedPackageResult } from '../core/OutdatedPackageResult.js'
import { createBranchName } from '../git/createBranchName.js'
import type { BranchFinder } from '../github/branch/finder/BranchFinder.js'
import type { PullRequestsCloser } from '../github/pull-request/closer/PullRequestsCloser.js'
import type { PullRequestFinder } from '../github/pull-request/finder/PullRequestFinder.js'
import { logger } from '../logger/logger.js'
import {
  createDependencyPullRequest,
  type CreateDependencyPullRequestDependencies
} from './createDependencyPullRequest.js'
import { OutdatedPullRequestStrategy } from './OutdatedPullRequestStrategy.js'

export interface ProcessOutdatedPackageDependencies extends CreateDependencyPullRequestDependencies {
  branchFinder: BranchFinder
  pullRequestFinder: PullRequestFinder
  pullRequestsCloser: PullRequestsCloser
}

/**
 * Processes one dependency using the selected strategy for existing pull requests.
 * @param outdatedPackage - The dependency update to process.
 * @param strategy - How to handle open pull requests for the dependency.
 * @param dependencies - The operations used to find, create, and close dependency pull requests.
 * @returns The outcome for the dependency update.
 */
export const processOutdatedPackage = async (
  outdatedPackage: OutdatedPackage,
  strategy: OutdatedPullRequestStrategy,
  dependencies: ProcessOutdatedPackageDependencies
): Promise<OutdatedPackageResult> => {
  const { branchFinder, pullRequestFinder, pullRequestsCloser } = dependencies
  const branchName = createBranchName(outdatedPackage)
  logger.trace(`branchName=${branchName}`)

  if (branchFinder.findByName(branchName) !== undefined) {
    logger.info(`Skip ${outdatedPackage.name} because ${branchName} branch already exists on remote.`)
    return { status: 'skipped', outdatedPackage }
  }

  if (strategy === OutdatedPullRequestStrategy.Skip) {
    const pullRequests = pullRequestFinder.findByPackageName(outdatedPackage.name)
    logger.trace(`pullRequests=${JSON.stringify(pullRequests)}`)
    if (pullRequests.length > 0) {
      logger.info(`Skip ${outdatedPackage.name} because outdated pull requests exist.`)
      return { status: 'skipped', outdatedPackage }
    }
  }

  const afterCreate = strategy === OutdatedPullRequestStrategy.Recreate
    ? async () => {
      const pullRequests = pullRequestFinder.findByPackageName(outdatedPackage.name)
      logger.trace(`pullRequests=${JSON.stringify(pullRequests)}`)
      await pullRequestsCloser.close(pullRequests)
    }
    : undefined
  return await createDependencyPullRequest(dependencies, outdatedPackage, branchName, afterCreate)
}
