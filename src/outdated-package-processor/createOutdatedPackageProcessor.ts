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
import type { OutdatedPackageProcessor } from './OutdatedPackageProcessor.js'
import { OutdatedPullRequestStrategy } from './OutdatedPullRequestStrategy.js'

interface ProcessorDependencies extends CreateDependencyPullRequestDependencies {
  branchFinder: BranchFinder
  pullRequestFinder: PullRequestFinder
  pullRequestsCloser: PullRequestsCloser
}

/**
 * Creates a processor that uses the selected strategy for existing dependency pull requests.
 * @param strategy - How to handle open pull requests for the dependency.
 * @param dependencies - The operations used to find, create, and close dependency pull requests.
 * @returns A processor for one dependency at a time.
 */
export const createOutdatedPackageProcessor = (
  strategy: OutdatedPullRequestStrategy,
  dependencies: ProcessorDependencies
): OutdatedPackageProcessor => ({
  async process (outdatedPackage: OutdatedPackage): Promise<OutdatedPackageResult> {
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
})
