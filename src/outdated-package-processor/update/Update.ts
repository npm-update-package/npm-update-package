import { randomUUID } from 'node:crypto'
import {
  coerce,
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
import type { BranchFinder } from '../../github/branch/finder/BranchFinder.js'
import type { PullRequest } from '../../github/GitHub.js'
import type { PullRequestCreator } from '../../github/pull-request/creator/PullRequestCreator.js'
import { isPullRequestByNpmUpdatePackage } from '../../github/pull-request/finder/isPullRequestByNpmUpdatePackage.js'
import type { PullRequestFinder } from '../../github/pull-request/finder/PullRequestFinder.js'
import { extractPullRequestMetadata } from '../../github/pull-request/metadata/extractPullRequestMetadata.js'
import { logger } from '../../logger/logger.js'
import { readPackageJson } from '../../package-json/readPackageJson.js'
import type { PackageManager } from '../../package-manager/PackageManager.js'
import { compareSemVers } from '../../semver/compareSemVers.js'
import { SemVer } from '../../semver/SemVer.js'
import type { Create } from '../create/Create.js'
import type { OutdatedPackageProcessor } from '../OutdatedPackageProcessor.js'

const seriesOf = ({ major, minor }: SemVer): string => major === 0 ? `v0.${minor}.x` : `v${major}.x`

const isInSeries = (ref: string, series: string): boolean => {
  if (ref === series || (ref.startsWith(`${series}-`) && /^\d+$/.test(ref.slice(series.length + 1)))) {
    return true
  }

  const release = valid(ref)
  return release !== null && seriesOf(SemVer.of(release)) === series
}

export class Update implements OutdatedPackageProcessor {
  constructor (private readonly dependencies: {
    git: Git
    packageManager: PackageManager
    pullRequestCreator: PullRequestCreator
    branchFinder: BranchFinder
    commitMessageCreator: CommitMessageCreator
    pullRequestFinder: PullRequestFinder
    packageUpdater: PackageUpdater
    create: Create
  }) {}

  private async updateExisting (
    outdatedPackage: OutdatedPackage, pullRequest: PullRequest, isRepairOnly = false
  ): Promise<OutdatedPackageResult> {
    const { git, packageManager } = this.dependencies
    const metadata = extractPullRequestMetadata(pullRequest.body ?? '')
    const reported = metadata?.packages[0]
    if (!isPullRequestByNpmUpdatePackage(pullRequest) || metadata?.packages.length !== 1 ||
      reported?.name !== outdatedPackage.name || valid(reported.currentVersion) === null ||
      valid(reported.newVersion) === null || seriesOf(SemVer.of(reported.newVersion)) !== seriesOf(outdatedPackage.newVersion)) {
      return this.skip(outdatedPackage, `cannot verify ownership of pull request #${pullRequest.number}`)
    }

    const base = await git.getRevision()
    const head = await git.fetchBranch(pullRequest.head.ref)
    if (head !== pullRequest.head.sha) {
      return this.skip(outdatedPackage, `pull request #${pullRequest.number} changed during the run`)
    }

    const previous = {
      ...outdatedPackage,
      level: reported.level,
      currentVersion: SemVer.of(reported.currentVersion),
      newVersion: SemVer.of(reported.newVersion)
    }
    if (metadata.headSha === undefined && pullRequest.head.ref !== createBranchName(previous)) {
      return this.skip(outdatedPackage, `cannot verify the legacy branch of pull request #${pullRequest.number}`)
    }
    const commit = await git.getCommit(head)
    const pending = commit.message.split('\n').at(-1)?.match(/^npm-update-package-pr: (\d+) (\d+\.\d+\.\d+) (\d+\.\d+\.\d+)$/)
    const isRecovery = pending?.[1] === String(pullRequest.number) && metadata.headSha !== head
    if (isRepairOnly && !isRecovery) {
      return { status: 'skipped', outdatedPackage }
    }
    const managedHead = isRecovery ? commit.parents[0] : head
    if (managedHead === undefined || !(metadata.headSha === undefined
      ? await this.isLegacyHead(previous, managedHead, base)
      : metadata.headSha === managedHead)) {
      return this.skip(outdatedPackage, `pull request #${pullRequest.number} contains an unrecognized commit`)
    }

    const transaction = new GitTransaction({
      git,
      branchName: `npm-update-package-work/${randomUUID()}`,
      files: [packageManager.packageFile, packageManager.lockFile],
      startPoint: head
    })

    if (isRecovery) {
      return await this.repair(outdatedPackage, pullRequest, head, commit.author, pending, transaction)
    }

    return gt(outdatedPackage.newVersion.version, reported.newVersion)
      ? await transaction.run(async ({ branchName, files }) =>
        await this.pushUpdate(outdatedPackage, pullRequest, previous, base, branchName, files)
      )
      : this.skip(outdatedPackage, `pull request #${pullRequest.number} already targets that version or a newer one`)
  }

  private async repair (
    outdatedPackage: OutdatedPackage,
    pullRequest: PullRequest,
    head: string,
    author: string,
    marker: RegExpMatchArray,
    transaction: GitTransaction
  ): Promise<OutdatedPackageResult> {
    const { git, packageManager, pullRequestCreator } = this.dependencies
    const from = marker[2]
    const to = marker[3]
    if (from === undefined || to === undefined || valid(from) === null || valid(to) === null ||
      author !== await git.getAuthor() || seriesOf(SemVer.of(to)) !== seriesOf(outdatedPackage.newVersion)) {
      return this.skip(outdatedPackage, `cannot verify the pending update to pull request #${pullRequest.number}`)
    }
    const currentVersion = SemVer.of(from)
    const newVersion = SemVer.of(to)
    const level = compareSemVers(currentVersion, newVersion)
    if (level === undefined || !gt(to, from)) {
      return this.skip(outdatedPackage, `pull request #${pullRequest.number} has an invalid pending version`)
    }
    const recovered = { ...outdatedPackage, currentVersion, newVersion, level }
    return await transaction.run(async () => {
      if (!await this.hasVersion(recovered)) {
        return this.skip(outdatedPackage, `pull request #${pullRequest.number} does not contain the pending version`)
      }
      await packageManager.install()
      const details = await pullRequestCreator.createDetails(recovered, head)
      await pullRequestCreator.update(pullRequest, head, details)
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
    const { git, packageUpdater, commitMessageCreator, pullRequestCreator } = this.dependencies
    if (!await this.hasVersion(previous)) {
      return this.skip(outdatedPackage, `pull request #${pullRequest.number} does not contain its reported version`)
    }
    try {
      await git.mergeWithoutCommit(base)
    } catch {
      return this.skip(outdatedPackage, `could not merge the base into pull request #${pullRequest.number}`)
    }

    await packageUpdater.update(outdatedPackage, true)
    if (!await this.hasVersion(outdatedPackage)) {
      return this.skip(outdatedPackage, `the manifest no longer contains the selected update for #${pullRequest.number}`)
    }

    await git.add(...files)
    const message = commitMessageCreator.create(outdatedPackage)
    await git.commit(`${message}\n\nnpm-update-package-pr: ${pullRequest.number} ${outdatedPackage.currentVersion.version} ${outdatedPackage.newVersion.version}`)
    const head = await git.getRevision()
    const details = await pullRequestCreator.createDetails(outdatedPackage, head)
    await pullRequestCreator.verifyCurrent(pullRequest, pullRequest.head.sha)
    await git.pushToBranch(branchName, pullRequest.head.ref)
    await pullRequestCreator.update(pullRequest, head, details)
    logger.info(`Updated pull request #${pullRequest.number}. ${pullRequest.html_url}`)
    return { status: 'updated', outdatedPackage }
  }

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

  private async hasVersion ({ name, dependencyType, newVersion }: OutdatedPackage): Promise<boolean> {
    const manifest = await readPackageJson(this.dependencies.packageManager.packageFile)
    const version = manifest[dependencyType]?.[name]
    return typeof version === 'string' &&
      coerce(version, { includePrerelease: true })?.version === newVersion.version
  }

  private skip (outdatedPackage: OutdatedPackage, reason: string): OutdatedPackageResult {
    logger.info(`Skip ${outdatedPackage.name} because ${reason}.`)
    return { status: 'skipped', outdatedPackage }
  }

  private async repairOlderSeries (outdatedPackage: OutdatedPackage, pullRequests: PullRequest[], prefix: string): Promise<void> {
    for (const pullRequest of pullRequests) {
      const metadata = extractPullRequestMetadata(pullRequest.body ?? '')
      const version = metadata?.packages[0]?.newVersion
      if (version === undefined || valid(version) === null || metadata?.headSha === pullRequest.head.sha ||
        !isPullRequestByNpmUpdatePackage(pullRequest)) {
        continue
      }
      const newVersion = SemVer.of(version)
      const series = seriesOf(newVersion)
      const matches = pullRequests.filter(({ head }) => isInSeries(head.ref.slice(prefix.length), series))
      if (matches.length !== 1 || matches[0]?.number !== pullRequest.number) {
        continue
      }
      try {
        await this.updateExisting({ ...outdatedPackage, newVersion }, pullRequest, true)
      } catch (error) {
        logger.error(error)
      }
    }
  }

  async process (outdatedPackage: OutdatedPackage): Promise<OutdatedPackageResult> {
    const { git, pullRequestCreator, pullRequestFinder, branchFinder, create } = this.dependencies
    try {
      if (!await git.isClean()) {
        return this.skip(outdatedPackage, 'the working tree has tracked changes')
      }

      const prefix = `npm-update-package/${outdatedPackage.name}/`
      const series = seriesOf(outdatedPackage.newVersion)
      const pullRequests = pullRequestFinder.findOpenByBranchPrefix(pullRequestCreator.defaultBranch, prefix)
      const candidates = pullRequests.filter(({ head }) => isInSeries(head.ref.slice(prefix.length), series))

      if (candidates.length > 1) {
        return this.skip(outdatedPackage, 'multiple pull requests match the release series')
      }

      await this.repairOlderSeries(outdatedPackage, pullRequests.filter(pullRequest => !candidates.includes(pullRequest)), prefix)

      const [pullRequest] = candidates
      if (pullRequest !== undefined) {
        return await this.updateExisting(outdatedPackage, pullRequest)
      }

      const preferred = `${prefix}${series}`
      let branchName = preferred
      let suffix = 2
      while (branchFinder.findByName(branchName) !== undefined) {
        branchName = `${preferred}-${suffix}`
        suffix++
      }
      return await create.process(outdatedPackage, branchName)
    } catch (error) {
      logger.error(error)
      return { status: 'failed', outdatedPackage, error }
    }
  }
}
