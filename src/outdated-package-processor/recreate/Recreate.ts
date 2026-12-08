import type { OutdatedPackage } from '../../core/OutdatedPackage.js'
import type { OutdatedPackageResult } from '../../core/OutdatedPackageResult.js'
import { createBranchName } from '../../git/createBranchName.js'
import type { BranchFinder } from '../../github/branch/finder/BranchFinder.js'
import type { PullRequestsCloser } from '../../github/pull-request/closer/PullRequestsCloser.js'
import type { PullRequestFinder } from '../../github/pull-request/finder/PullRequestFinder.js'
import { logger } from '../../logger/logger.js'
import {
  createDependencyPullRequest,
  type CreateDependencyPullRequestDependencies
} from '../createDependencyPullRequest.js'
import type { OutdatedPackageProcessor } from '../OutdatedPackageProcessor.js'

/** Opens a replacement pull request before closing older pull requests for the dependency. */
export class Recreate implements OutdatedPackageProcessor {
  constructor (private readonly dependencies: CreateDependencyPullRequestDependencies & {
    branchFinder: BranchFinder
    pullRequestFinder: PullRequestFinder
    pullRequestsCloser: PullRequestsCloser
  }) {}

  async process (outdatedPackage: OutdatedPackage): Promise<OutdatedPackageResult> {
    const { branchFinder } = this.dependencies
    const branchName = createBranchName(outdatedPackage)
    logger.trace(`branchName=${branchName}`)

    if (branchFinder.findByName(branchName) !== undefined) {
      logger.info(`Skip ${outdatedPackage.name} because ${branchName} branch already exists on remote.`)
      return {
        status: 'skipped',
        outdatedPackage
      }
    }

    return await createDependencyPullRequest(this.dependencies, outdatedPackage, branchName, async () => {
      const { pullRequestFinder, pullRequestsCloser } = this.dependencies
      const pullRequests = pullRequestFinder.findByPackageName(outdatedPackage.name)
      logger.trace(`pullRequests=${JSON.stringify(pullRequests)}`)
      await pullRequestsCloser.close(pullRequests)
    })
  }
}
