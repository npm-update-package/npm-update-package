import { randomUUID } from 'node:crypto'
import {
  gt,
  valid
} from 'semver'
import type { OutdatedPackage } from '../../core/OutdatedPackage.js'
import type { OutdatedPackageResult } from '../../core/OutdatedPackageResult.js'
import type { PackageUpdater } from '../../core/PackageUpdater.js'
import type { CommitMessageCreator } from '../../git/CommitMessageCreator.js'
import { createBranchName } from '../../git/createBranchName.js'
import type { Git } from '../../git/Git.js'
import { GitTransaction } from '../../git/GitTransaction.js'
import type { PullRequest } from '../../github/GitHub.js'
import type { PullRequestCreator } from '../../github/pull-request/creator/PullRequestCreator.js'
import type { PullRequestEditor } from '../../github/pull-request/editor/PullRequestEditor.js'
import { isPullRequestByNpmUpdatePackage } from '../../github/pull-request/finder/isPullRequestByNpmUpdatePackage.js'
import { extractPullRequestMetadata } from '../../github/pull-request/metadata/extractPullRequestMetadata.js'
import {
  createPendingPullRequestUpdate,
  type PendingPullRequestUpdate,
  parsePendingPullRequestUpdate
} from '../../github/pull-request/metadata/PendingPullRequestUpdate.js'
import { logger } from '../../logger/logger.js'
import type { PackageManager } from '../../package-manager/PackageManager.js'
import { hasDependencyVersion } from '../../package-json/hasDependencyVersion.js'
import { readPackageJson } from '../../package-json/readPackageJson.js'
import { compareSemVers } from '../../semver/compareSemVers.js'
import { seriesOf } from '../../semver/releaseSeries.js'
import { SemVer } from '../../semver/SemVer.js'
import { skipUpdate } from './skipUpdate.js'

/**
 * Verifies and updates an existing dependency pull request.
 * @remarks If the branch push succeeds before the pull request edit fails, a subsequent run can finish the edit.
 */
export class ExistingPullRequestUpdater {
  constructor (private readonly dependencies: {
    git: Git
    packageManager: PackageManager
    pullRequestCreator: PullRequestCreator
    pullRequestEditor: PullRequestEditor
    commitMessageCreator: CommitMessageCreator
    packageUpdater: PackageUpdater
  }) {}

  private async repair (
    outdatedPackage: OutdatedPackage,
    pullRequest: PullRequest,
    head: string,
    author: string,
    pending: PendingPullRequestUpdate,
    transaction: GitTransaction
  ): Promise<OutdatedPackageResult> {
    const { git, packageManager, pullRequestCreator, pullRequestEditor } = this.dependencies
    const { from, to } = pending
    if (author !== await git.getAuthor() || seriesOf(SemVer.of(to)) !== seriesOf(outdatedPackage.newVersion)) {
      return skipUpdate(outdatedPackage, `cannot verify the pending update to pull request #${pullRequest.number}`)
    }
    const currentVersion = SemVer.of(from, true)
    const newVersion = SemVer.of(to, true)
    const level = compareSemVers(currentVersion, newVersion)
    if (level === undefined || !gt(to, from)) {
      return skipUpdate(outdatedPackage, `pull request #${pullRequest.number} has an invalid pending version`)
    }
    const recovered = { ...outdatedPackage, currentVersion, newVersion, level }
    return await transaction.run(async () => {
      if (!await this.hasVersion(recovered)) {
        return skipUpdate(outdatedPackage, `pull request #${pullRequest.number} does not contain the pending version`)
      }
      await packageManager.install()
      const details = await pullRequestCreator.createDetails(recovered, head)
      await pullRequestEditor.update(pullRequest, head, details)
      logger.info(`Repaired the details of pull request #${pullRequest.number}.`)
      return { status: 'updated', outdatedPackage: recovered }
    })
  }

  private async pushUpdate (
    outdatedPackage: OutdatedPackage,
    pullRequest: PullRequest,
    previous: OutdatedPackage,
    base: string,
    branchName: string,
    files: string[]
  ): Promise<OutdatedPackageResult> {
    const { git, packageUpdater, commitMessageCreator, pullRequestCreator, pullRequestEditor } = this.dependencies
    if (!await this.hasVersion(previous)) {
      return skipUpdate(outdatedPackage, `pull request #${pullRequest.number} does not contain its reported version`)
    }
    try {
      await git.mergeWithoutCommit(base)
    } catch {
      return skipUpdate(outdatedPackage, `could not merge the base into pull request #${pullRequest.number}`)
    }

    await packageUpdater.update(outdatedPackage, true)
    if (!await this.hasVersion(outdatedPackage)) {
      return skipUpdate(outdatedPackage, `the manifest no longer contains the selected update for #${pullRequest.number}`)
    }

    await git.add(...files)
    const message = commitMessageCreator.create(outdatedPackage)
    const marker = createPendingPullRequestUpdate(pullRequest.number, outdatedPackage.currentVersion.version, outdatedPackage.newVersion.version)
    await git.commit(`${message}\n\n${marker}`)
    const head = await git.getRevision()
    const details = await pullRequestCreator.createDetails(outdatedPackage, head)
    await pullRequestEditor.verifyCurrent(pullRequest, pullRequest.head.sha)
    await git.pushToBranch(branchName, pullRequest.head.ref)
    await pullRequestEditor.update(pullRequest, head, details)
    logger.info(`Updated pull request #${pullRequest.number}. ${pullRequest.html_url}`)
    return { status: 'updated', outdatedPackage }
  }

  /**
   * Checks whether a branch tip matches the original generated update when the PR has no recorded head SHA.
   * @param outdatedPackage - The dependency update reported in the pull request.
   * @param head - The candidate managed commit.
   * @param base - The current base commit.
   * @returns Whether the commit's parent, author, message, and changed files match the expected update.
   */
  private async isLegacyHead (outdatedPackage: OutdatedPackage, head: string, base: string): Promise<boolean> {
    const { git, commitMessageCreator, packageManager } = this.dependencies
    const { parents, author, message } = await git.getCommit(head)
    const [parent] = parents
    if (parent === undefined || parents.length !== 1 ||
      message !== commitMessageCreator.create(outdatedPackage).trim() ||
      author !== await git.getAuthor() || !await git.isAncestor(parent, base)) {
      return false
    }
    const files = await git.changedFiles(parent, head)
    return files.includes(packageManager.packageFile) &&
      files.every(file => file === packageManager.packageFile || file === packageManager.lockFile)
  }

  private async hasVersion (outdatedPackage: OutdatedPackage): Promise<boolean> {
    const manifest = await readPackageJson(this.dependencies.packageManager.packageFile)
    return hasDependencyVersion(manifest, outdatedPackage)
  }

  /**
   * Verifies the pull request and its branch before pushing an update or repairing an interrupted edit.
   * @param outdatedPackage - The dependency and release series to process.
   * @param pullRequest - The pull request as observed when it was selected.
   * @param base - The verified tip of the remote default branch.
   * @param mode - Use `repair-only` to finish a pending edit without pushing a new version.
   * @returns The result of updating, repairing, or skipping the pull request.
   */
  async update (
    outdatedPackage: OutdatedPackage,
    pullRequest: PullRequest,
    base: string,
    mode: 'update' | 'repair-only' = 'update'
  ): Promise<OutdatedPackageResult> {
    const { git, packageManager } = this.dependencies
    const metadata = extractPullRequestMetadata(pullRequest.body ?? '', pullRequest.number)
    const reported = metadata?.packages[0]
    if (!isPullRequestByNpmUpdatePackage(pullRequest) || metadata?.packages.length !== 1 ||
      reported?.name !== outdatedPackage.name || valid(reported.currentVersion) === null ||
      valid(reported.newVersion) === null || seriesOf(SemVer.of(reported.newVersion)) !== seriesOf(outdatedPackage.newVersion)) {
      return skipUpdate(outdatedPackage, `cannot verify ownership of pull request #${pullRequest.number}`)
    }

    const head = await git.fetchBranch(pullRequest.head.ref)
    if (head !== pullRequest.head.sha) {
      return skipUpdate(outdatedPackage, `pull request #${pullRequest.number} changed during the run`)
    }

    const previous = {
      ...outdatedPackage,
      level: reported.level,
      currentVersion: SemVer.of(reported.currentVersion, true),
      newVersion: SemVer.of(reported.newVersion, true)
    }
    if (metadata.headSha === undefined && pullRequest.head.ref !== createBranchName(previous)) {
      return skipUpdate(outdatedPackage, `cannot verify the legacy branch of pull request #${pullRequest.number}`)
    }
    const commit = await git.getCommit(head)
    const pending = parsePendingPullRequestUpdate(commit.message)
    const isRecovery = pending?.pullNumber === String(pullRequest.number) && metadata.headSha !== head
    if (mode === 'repair-only' && !isRecovery) {
      return { status: 'skipped', outdatedPackage }
    }
    const managedHead = isRecovery ? commit.parents[0] : head
    if (managedHead === undefined || !(metadata.headSha === undefined
      ? await this.isLegacyHead(previous, managedHead, base)
      : metadata.headSha === managedHead)) {
      return skipUpdate(outdatedPackage, `pull request #${pullRequest.number} contains an unrecognized commit`)
    }

    const transaction = new GitTransaction({
      git,
      branchName: `npm-update-package-work/${randomUUID()}`,
      files: [packageManager.packageFile, packageManager.lockFile],
      startCommit: head
    })

    if (isRecovery) {
      return await this.repair(outdatedPackage, pullRequest, head, commit.author, pending, transaction)
    }

    return gt(outdatedPackage.newVersion.version, reported.newVersion)
      ? await transaction.run(async ({ branchName, files }) =>
        await this.pushUpdate(outdatedPackage, pullRequest, previous, base, branchName, files)
      )
      : skipUpdate(outdatedPackage, `pull request #${pullRequest.number} already targets that version or a newer one`)
  }
}
