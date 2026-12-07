import type { OutdatedPackage } from '../../core/OutdatedPackage.js'
import type { OutdatedPackageResult } from '../../core/OutdatedPackageResult.js'
import type { PackageUpdater } from '../../core/PackageUpdater.js'
import type { CommitMessageCreator } from '../../git/CommitMessageCreator.js'
import { createBranchName } from '../../git/createBranchName.js'
import type { Git } from '../../git/Git.js'
import { GitTransaction } from '../../git/GitTransaction.js'
import type { BranchFinder } from '../../github/branch/finder/BranchFinder.js'
import type { PullRequestsCloser } from '../../github/pull-request/closer/PullRequestsCloser.js'
import type { PullRequestCreator } from '../../github/pull-request/creator/PullRequestCreator.js'
import type { PullRequestFinder } from '../../github/pull-request/finder/PullRequestFinder.js'
import { logger } from '../../logger/logger.js'
import type { PackageManager } from '../../package-manager/PackageManager.js'
import type { OutdatedPackageProcessor } from '../OutdatedPackageProcessor.js'

export class Recreate implements OutdatedPackageProcessor {
  private readonly git: Git
  private readonly packageManager: PackageManager
  private readonly pullRequestCreator: PullRequestCreator
  private readonly branchFinder: BranchFinder
  private readonly commitMessageCreator: CommitMessageCreator
  private readonly packageUpdater: PackageUpdater
  private readonly pullRequestFinder: PullRequestFinder
  private readonly pullRequestsCloser: PullRequestsCloser

  constructor ({
    git,
    packageManager,
    pullRequestCreator,
    branchFinder,
    commitMessageCreator,
    packageUpdater,
    pullRequestFinder,
    pullRequestsCloser
  }: {
    git: Git
    packageManager: PackageManager
    pullRequestCreator: PullRequestCreator
    branchFinder: BranchFinder
    commitMessageCreator: CommitMessageCreator
    packageUpdater: PackageUpdater
    pullRequestFinder: PullRequestFinder
    pullRequestsCloser: PullRequestsCloser
  }) {
    this.git = git
    this.packageManager = packageManager
    this.pullRequestCreator = pullRequestCreator
    this.branchFinder = branchFinder
    this.commitMessageCreator = commitMessageCreator
    this.packageUpdater = packageUpdater
    this.pullRequestFinder = pullRequestFinder
    this.pullRequestsCloser = pullRequestsCloser
  }

  async process (outdatedPackage: OutdatedPackage): Promise<OutdatedPackageResult> {
    const branchName = createBranchName(outdatedPackage)
    logger.trace(`branchName=${branchName}`)

    if (this.branchFinder.findByName(branchName) !== undefined) {
      logger.info(`Skip ${outdatedPackage.name} because ${branchName} branch already exists on remote.`)
      return {
        status: 'skipped',
        outdatedPackage
      }
    }

    if (await this.pullRequestFinder.hasUpdateForVersion(
      this.pullRequestCreator.defaultBranch, outdatedPackage, this.git, this.packageManager.packageFile
    )) {
      logger.info(`Skip ${outdatedPackage.name} because an open pull request already targets v${outdatedPackage.newVersion.version}.`)
      return { status: 'skipped', outdatedPackage }
    }

    const transaction = new GitTransaction({
      git: this.git,
      branchName,
      files: [this.packageManager.packageFile, this.packageManager.lockFile]
    })
    return await transaction.run<OutdatedPackageResult>(async ({ git, branchName }) => {
      try {
        await this.packageUpdater.update(outdatedPackage)
      } catch (error) {
        logger.error(error)
        return {
          status: 'failed',
          outdatedPackage,
          error
        }
      }

      logger.info(`${outdatedPackage.name} has updated from v${outdatedPackage.currentVersion.version} to v${outdatedPackage.newVersion.version}`)
      await git.add(this.packageManager.packageFile, this.packageManager.lockFile)
      const message = this.commitMessageCreator.create(outdatedPackage)
      logger.trace(`message=${message}`)
      await git.commit(message)
      await git.push(branchName)
      const pullRequest = await this.pullRequestCreator.create({
        outdatedPackage,
        branchName
      })
      logger.trace(`pullRequest=${JSON.stringify(pullRequest)}`)
      logger.info(`Pull request for ${outdatedPackage.name} has created. ${pullRequest.html_url}`)
      const pullRequests = this.pullRequestFinder.findByPackageName(outdatedPackage.name)
      logger.trace(`pullRequests=${JSON.stringify(pullRequests)}`)
      await this.pullRequestsCloser.close(pullRequests)
      return {
        status: 'created',
        outdatedPackage
      }
    })
  }
}
