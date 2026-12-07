import { randomUUID } from 'node:crypto'
import type { OutdatedPackage } from '../../core/OutdatedPackage.js'
import type { OutdatedPackageResult } from '../../core/OutdatedPackageResult.js'
import type { PackageUpdater } from '../../core/PackageUpdater.js'
import type { CommitMessageCreator } from '../../git/CommitMessageCreator.js'
import { createBranchName } from '../../git/createBranchName.js'
import type { Git } from '../../git/Git.js'
import { GitTransaction } from '../../git/GitTransaction.js'
import type { BranchFinder } from '../../github/branch/finder/BranchFinder.js'
import type { PullRequestCreator } from '../../github/pull-request/creator/PullRequestCreator.js'
import type { PullRequestFinder } from '../../github/pull-request/finder/PullRequestFinder.js'
import { logger } from '../../logger/logger.js'
import type { PackageManager } from '../../package-manager/PackageManager.js'
import type { OutdatedPackageProcessor } from '../OutdatedPackageProcessor.js'

export class Create implements OutdatedPackageProcessor {
  private readonly git: Git
  private readonly packageManager: PackageManager
  private readonly pullRequestCreator: PullRequestCreator
  private readonly pullRequestFinder: PullRequestFinder
  private readonly branchFinder: BranchFinder
  private readonly commitMessageCreator: CommitMessageCreator
  private readonly packageUpdater: PackageUpdater

  constructor ({
    git,
    packageManager,
    pullRequestCreator,
    pullRequestFinder,
    branchFinder,
    commitMessageCreator,
    packageUpdater
  }: {
    git: Git
    packageManager: PackageManager
    pullRequestCreator: PullRequestCreator
    pullRequestFinder: PullRequestFinder
    branchFinder: BranchFinder
    commitMessageCreator: CommitMessageCreator
    packageUpdater: PackageUpdater
  }) {
    this.git = git
    this.packageManager = packageManager
    this.pullRequestCreator = pullRequestCreator
    this.pullRequestFinder = pullRequestFinder
    this.branchFinder = branchFinder
    this.commitMessageCreator = commitMessageCreator
    this.packageUpdater = packageUpdater
  }

  async process (outdatedPackage: OutdatedPackage, seriesBranch?: string): Promise<OutdatedPackageResult> {
    const branchName = seriesBranch ?? createBranchName(outdatedPackage)
    logger.trace(`branchName=${branchName}`)

    if (this.branchFinder.findByName(branchName) !== undefined) {
      logger.info(`Skip ${outdatedPackage.name} because ${branchName} branch already exists on remote.`)
      return {
        status: 'skipped',
        outdatedPackage
      }
    }

    if (seriesBranch === undefined && this.pullRequestFinder.hasUpdateForVersion(this.pullRequestCreator.defaultBranch, outdatedPackage)) {
      logger.info(`Skip ${outdatedPackage.name} because an open pull request already targets v${outdatedPackage.newVersion.version}.`)
      return { status: 'skipped', outdatedPackage }
    }

    const transaction = new GitTransaction({
      git: this.git,
      branchName: seriesBranch === undefined ? branchName : `npm-update-package-work/${randomUUID()}`,
      files: [this.packageManager.packageFile, this.packageManager.lockFile],
      ...(seriesBranch !== undefined && { startPoint: await this.git.getRevision() })
    })
    return await transaction.run<OutdatedPackageResult>(async ({ git, branchName: localBranch }) => {
      try {
        if (seriesBranch === undefined) {
          await this.packageUpdater.update(outdatedPackage)
        } else {
          await this.packageUpdater.update(outdatedPackage, true)
        }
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
      const headSha = seriesBranch === undefined ? undefined : await git.getRevision()
      if (seriesBranch === undefined) {
        await git.push(localBranch)
      } else {
        await git.pushToBranch(localBranch, branchName)
      }
      const pullRequest = await this.pullRequestCreator.create({
        outdatedPackage,
        branchName,
        ...(headSha !== undefined && { headSha })
      })
      logger.trace(`pullRequest=${JSON.stringify(pullRequest)}`)
      logger.info(`Pull request for ${outdatedPackage.name} has created. ${pullRequest.html_url}`)
      return {
        status: 'created',
        outdatedPackage
      }
    })
  }
}
