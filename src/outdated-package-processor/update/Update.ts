import { valid } from 'semver'
import type { OutdatedPackage } from '../../core/OutdatedPackage.js'
import type { OutdatedPackageResult } from '../../core/OutdatedPackageResult.js'
import type { BranchFinder } from '../../github/branch/finder/BranchFinder.js'
import type { PullRequest } from '../../github/GitHub.js'
import type { PullRequestEditor } from '../../github/pull-request/editor/PullRequestEditor.js'
import { isPullRequestByNpmUpdatePackage } from '../../github/pull-request/finder/isPullRequestByNpmUpdatePackage.js'
import type { PullRequestFinder } from '../../github/pull-request/finder/PullRequestFinder.js'
import { extractPullRequestMetadata } from '../../github/pull-request/metadata/extractPullRequestMetadata.js'
import { logger } from '../../logger/logger.js'
import {
  isInSeries,
  seriesOf
} from '../../semver/releaseSeries.js'
import { SemVer } from '../../semver/SemVer.js'
import {
  createDependencyPullRequest,
  type CreateDependencyPullRequestDependencies
} from '../create/createDependencyPullRequest.js'
import type { OutdatedPackageProcessor } from '../OutdatedPackageProcessor.js'
import { ExistingPullRequestUpdater } from './ExistingPullRequestUpdater.js'
import { skipUpdate } from './skipUpdate.js'

/**
 * Keeps one open pull request per dependency and release series when possible.
 */
export class Update implements OutdatedPackageProcessor {
  private readonly existingPullRequestUpdater: ExistingPullRequestUpdater

  constructor (private readonly dependencies: CreateDependencyPullRequestDependencies & {
    pullRequestEditor: PullRequestEditor
    branchFinder: BranchFinder
    pullRequestFinder: PullRequestFinder
  }) {
    this.existingPullRequestUpdater = new ExistingPullRequestUpdater(dependencies)
  }

  /**
   * Retries interrupted pull request edits for other release series.
   * @param outdatedPackage - The dependency selected for this run.
   * @param pullRequests - The open pull requests outside the selected series.
   * @param prefix - The dependency's branch prefix.
   * @param base - The verified tip of the remote default branch.
   */
  private async repairOlderSeries (outdatedPackage: OutdatedPackage, pullRequests: PullRequest[], prefix: string, base: string): Promise<void> {
    for (const pullRequest of pullRequests) {
      const metadata = extractPullRequestMetadata(pullRequest.body ?? '', pullRequest.number)
      const version = metadata?.packages[0]?.newVersion
      if (version === undefined || valid(version) === null || metadata?.headSha === pullRequest.head.sha) {
        continue
      }
      const newVersion = SemVer.of(version)
      const series = seriesOf(newVersion)
      const matches = pullRequests.filter(({ head }) => isInSeries(head.ref.slice(prefix.length), series))
      if (matches.length !== 1 || matches[0]?.number !== pullRequest.number) {
        continue
      }
      try {
        await this.existingPullRequestUpdater.update({ ...outdatedPackage, newVersion }, pullRequest, base, 'repair-only')
      } catch (error) {
        logger.error(error)
      }
    }
  }

  /**
   * Updates the matching pull request or creates one on an available series branch.
   * @param outdatedPackage - The dependency update selected for this run.
   * @returns The result of processing the selected update.
   */
  async process (outdatedPackage: OutdatedPackage): Promise<OutdatedPackageResult> {
    const { git, pullRequestCreator, pullRequestFinder, branchFinder } = this.dependencies
    try {
      if (!await git.isClean()) {
        return skipUpdate(outdatedPackage, 'the working tree has tracked changes')
      }

      const defaultBranch = pullRequestCreator.defaultBranch
      const base = await git.getRemoteBranchRevision(defaultBranch)
      if (await git.getRevision() !== base) {
        return skipUpdate(outdatedPackage, `HEAD does not match origin/${defaultBranch}`)
      }

      const prefix = `npm-update-package/${outdatedPackage.name}/`
      const series = seriesOf(outdatedPackage.newVersion)
      const openPullRequests = pullRequestFinder.findOpenByBranchPrefix(defaultBranch, prefix)
      const pullRequests = openPullRequests.filter(pullRequest => isPullRequestByNpmUpdatePackage(pullRequest))
      const candidates = pullRequests.filter(({ head }) => isInSeries(head.ref.slice(prefix.length), series))

      if (candidates.length > 1) {
        return skipUpdate(outdatedPackage, 'multiple pull requests match the release series')
      }

      await this.repairOlderSeries(outdatedPackage, pullRequests.filter(pullRequest => !candidates.includes(pullRequest)), prefix, base)

      const [pullRequest] = candidates
      if (pullRequest !== undefined) {
        return await this.existingPullRequestUpdater.update(outdatedPackage, pullRequest, base)
      }

      const preferred = `${prefix}${series}`
      const occupiedByPullRequest = new Set(openPullRequests.map(({ head }) => head.ref))
      let branchName = preferred
      let suffix = 2
      while (occupiedByPullRequest.has(branchName) || branchFinder.findByName(branchName) !== undefined) {
        branchName = `${preferred}-${suffix}`
        suffix++
      }
      return await createDependencyPullRequest(this.dependencies, outdatedPackage, branchName, base)
    } catch (error) {
      logger.error(error)
      return { status: 'failed', outdatedPackage, error }
    }
  }
}
