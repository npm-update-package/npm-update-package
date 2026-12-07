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
import { SemVer } from '../../semver/SemVer.js'
import {
  createDependencyPullRequest,
  type CreateDependencyPullRequestDependencies
} from '../create/createDependencyPullRequest.js'
import type { OutdatedPackageProcessor } from '../OutdatedPackageProcessor.js'
import { ExistingPullRequestUpdater } from './ExistingPullRequestUpdater.js'
import {
  isInSeries,
  seriesOf
} from './releaseSeries.js'
import { skipUpdate } from './skipUpdate.js'

export class Update implements OutdatedPackageProcessor {
  private readonly existingPullRequestUpdater: ExistingPullRequestUpdater

  constructor (private readonly dependencies: CreateDependencyPullRequestDependencies & {
    pullRequestEditor: PullRequestEditor
    branchFinder: BranchFinder
    pullRequestFinder: PullRequestFinder
  }) {
    this.existingPullRequestUpdater = new ExistingPullRequestUpdater(dependencies)
  }

  private async repairOlderSeries (outdatedPackage: OutdatedPackage, pullRequests: PullRequest[], prefix: string): Promise<void> {
    for (const pullRequest of pullRequests) {
      const metadata = extractPullRequestMetadata(pullRequest.body ?? '', pullRequest.number)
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
        await this.existingPullRequestUpdater.update({ ...outdatedPackage, newVersion }, pullRequest, 'repair-only')
      } catch (error) {
        logger.error(error)
      }
    }
  }

  async process (outdatedPackage: OutdatedPackage): Promise<OutdatedPackageResult> {
    const { git, pullRequestCreator, pullRequestFinder, branchFinder } = this.dependencies
    try {
      if (!await git.isClean()) {
        return skipUpdate(outdatedPackage, 'the working tree has tracked changes')
      }

      const prefix = `npm-update-package/${outdatedPackage.name}/`
      const series = seriesOf(outdatedPackage.newVersion)
      const pullRequests = pullRequestFinder.findOpenByBranchPrefix(pullRequestCreator.defaultBranch, prefix)
      const candidates = pullRequests.filter(({ head }) => isInSeries(head.ref.slice(prefix.length), series))

      if (candidates.length > 1) {
        return skipUpdate(outdatedPackage, 'multiple pull requests match the release series')
      }

      await this.repairOlderSeries(outdatedPackage, pullRequests.filter(pullRequest => !candidates.includes(pullRequest)), prefix)

      const [pullRequest] = candidates
      if (pullRequest !== undefined) {
        return await this.existingPullRequestUpdater.update(outdatedPackage, pullRequest)
      }

      const preferred = `${prefix}${series}`
      let branchName = preferred
      let suffix = 2
      while (branchFinder.findByName(branchName) !== undefined) {
        branchName = `${preferred}-${suffix}`
        suffix++
      }
      return await createDependencyPullRequest(this.dependencies, outdatedPackage, branchName, true)
    } catch (error) {
      logger.error(error)
      return { status: 'failed', outdatedPackage, error }
    }
  }
}
