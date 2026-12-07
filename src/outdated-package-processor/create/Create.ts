import type { OutdatedPackage } from '../../core/OutdatedPackage.js'
import type { OutdatedPackageResult } from '../../core/OutdatedPackageResult.js'
import { createBranchName } from '../../git/createBranchName.js'
import type { BranchFinder } from '../../github/branch/finder/BranchFinder.js'
import type { PullRequestFinder } from '../../github/pull-request/finder/PullRequestFinder.js'
import { logger } from '../../logger/logger.js'
import type { OutdatedPackageProcessor } from '../OutdatedPackageProcessor.js'
import {
  createDependencyPullRequest,
  type CreateDependencyPullRequestDependencies
} from './createDependencyPullRequest.js'

export class Create implements OutdatedPackageProcessor {
  constructor (private readonly dependencies: CreateDependencyPullRequestDependencies & {
    branchFinder: BranchFinder
    pullRequestFinder: PullRequestFinder
  }) {}

  async process (outdatedPackage: OutdatedPackage): Promise<OutdatedPackageResult> {
    const { branchFinder, git, packageManager, pullRequestFinder, pullRequestCreator } = this.dependencies
    const branchName = createBranchName(outdatedPackage)
    logger.trace(`branchName=${branchName}`)

    if (branchFinder.findByName(branchName) !== undefined) {
      logger.info(`Skip ${outdatedPackage.name} because ${branchName} branch already exists on remote.`)
      return { status: 'skipped', outdatedPackage }
    }

    if (await pullRequestFinder.hasUpdateForVersion(pullRequestCreator.defaultBranch, outdatedPackage, git, packageManager.packageFile)) {
      logger.info(`Skip ${outdatedPackage.name} because an open pull request already targets v${outdatedPackage.newVersion.version}.`)
      return { status: 'skipped', outdatedPackage }
    }

    return await createDependencyPullRequest(this.dependencies, outdatedPackage, branchName)
  }
}
