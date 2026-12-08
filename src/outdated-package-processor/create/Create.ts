import type { OutdatedPackage } from '../../core/OutdatedPackage.js'
import type { OutdatedPackageResult } from '../../core/OutdatedPackageResult.js'
import { createBranchName } from '../../git/createBranchName.js'
import type { BranchFinder } from '../../github/branch/finder/BranchFinder.js'
import { logger } from '../../logger/logger.js'
import {
  createDependencyPullRequest,
  type CreateDependencyPullRequestDependencies
} from '../createDependencyPullRequest.js'
import type { OutdatedPackageProcessor } from '../OutdatedPackageProcessor.js'

/** Opens a pull request for each selected version while keeping older pull requests open. */
export class Create implements OutdatedPackageProcessor {
  constructor (private readonly dependencies: CreateDependencyPullRequestDependencies & {
    branchFinder: BranchFinder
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

    return await createDependencyPullRequest(this.dependencies, outdatedPackage, branchName)
  }
}
