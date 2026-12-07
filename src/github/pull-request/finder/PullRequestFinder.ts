import {
  gt,
  valid
} from 'semver'
import type { OutdatedPackage } from '../../../core/OutdatedPackage.js'
import type { Git } from '../../../git/Git.js'
import { hasDependencyVersion } from '../../../package-json/hasDependencyVersion.js'
import { parsePackageJson } from '../../../package-json/parsePackageJson.js'
import { seriesOf } from '../../../semver/releaseSeries.js'
import { SemVer } from '../../../semver/SemVer.js'
import type { PullRequest } from '../../GitHub.js'
import { extractPullRequestMetadata } from '../metadata/extractPullRequestMetadata.js'
import { parsePendingPullRequestUpdate } from '../metadata/PendingPullRequestUpdate.js'
import { isPullRequestByNpmUpdatePackage } from './isPullRequestByNpmUpdatePackage.js'

export class PullRequestFinder {
  constructor (private readonly pullRequests: PullRequest[]) {}

  /**
   * Checks the pushed commit for a matching update whose pull request body still reports the previous version.
   * @param pullRequest - The open pull request to inspect.
   * @param previousVersion - The version that the PR body reports.
   * @param recordedHead - The last managed commit recorded in its body, if available.
   * @param outdatedPackage - The selected dependency update.
   * @param git - The Git operations used to inspect the branch.
   * @param packageFile - The repository-relative path of the package manifest.
   * @returns Whether the pushed commit is a pending update to the selected version.
   */
  private async hasPendingUpdate (
    pullRequest: PullRequest,
    previousVersion: SemVer,
    recordedHead: string | undefined,
    outdatedPackage: OutdatedPackage,
    git: Git,
    packageFile: string
  ): Promise<boolean> {
    const head = await git.fetchBranch(pullRequest.head.ref, false)
    if (head === recordedHead) {
      return false
    }
    const { parents, message } = await git.getCommit(head)
    const [parent] = parents
    const pending = parsePendingPullRequestUpdate(message)
    if (parent === undefined || (recordedHead !== undefined && parent !== recordedHead) ||
      pending?.pullNumber !== String(pullRequest.number) ||
      pending.to !== outdatedPackage.newVersion.version || !gt(pending.to, pending.from)) {
      if (head !== pullRequest.head.sha) {
        throw new Error(`Pull request #${pullRequest.number} changed while checking for a pending update.`)
      }
      return false
    }
    if (recordedHead === undefined) {
      const previousManifest = parsePackageJson(await git.readFileAtRevision(parent, packageFile))
      if (!hasDependencyVersion(previousManifest, { ...outdatedPackage, newVersion: previousVersion })) {
        return false
      }
    }
    const manifest = parsePackageJson(await git.readFileAtRevision(head, packageFile))
    return hasDependencyVersion(manifest, outdatedPackage)
  }

  /**
   * Finds open pull requests whose head and base are in the same repository.
   * @param baseBranch - The branch the pull requests must target.
   * @param prefix - The prefix their head branch names must share.
   * @returns Matching pull requests from the supplied snapshot.
   */
  findOpenByBranchPrefix (baseBranch: string, prefix: string): PullRequest[] {
    return this.pullRequests.filter(pullRequest =>
      pullRequest.state === 'open' && pullRequest.base.ref === baseBranch &&
      pullRequest.head.repo?.id === pullRequest.base.repo.id && pullRequest.head.ref.startsWith(prefix)
    )
  }

  /**
   * Checks whether an open managed pull request already targets the selected version.
   * @param baseBranch - The branch the pull request must target.
   * @param outdatedPackage - The update whose dependency name and proposed version must match.
   * @param git - The Git operations used when the PR body has not caught up to its branch.
   * @param packageFile - The repository-relative path of the package manifest.
   * @returns Whether a matching version is recorded in the pull request or verified in a pending branch update.
   */
  async hasUpdateForVersion (baseBranch: string, outdatedPackage: OutdatedPackage, git: Git, packageFile: string): Promise<boolean> {
    const { name, newVersion } = outdatedPackage
    const prefix = `npm-update-package/${name}/`
    for (const pullRequest of this.findOpenByBranchPrefix(baseBranch, prefix)) {
      if (!isPullRequestByNpmUpdatePackage(pullRequest) || pullRequest.body === null) {
        continue
      }
      const metadata = extractPullRequestMetadata(pullRequest.body, pullRequest.number)
      if (metadata === undefined) {
        continue
      }
      if (metadata.headSha !== undefined && metadata.packages.some(pkg => pkg.name === name && pkg.newVersion === newVersion.version)) {
        return true
      }
      const [previous] = metadata.packages
      if (metadata.packages.length !== 1 || previous?.name !== name ||
        valid(previous.newVersion) === null || !gt(newVersion.version, previous.newVersion)) {
        continue
      }
      const previousVersion = SemVer.of(previous.newVersion, true)
      if (seriesOf(previousVersion) !== seriesOf(newVersion) ||
        (metadata.headSha === undefined && pullRequest.head.ref !== `${prefix}v${previousVersion.version}`)) {
        continue
      }
      if (await this.hasPendingUpdate(pullRequest, previousVersion, metadata.headSha, outdatedPackage, git, packageFile)) {
        return true
      }
    }
    return false
  }

  findByPackageName (packageName: string): PullRequest[] {
    return this.pullRequests
      .filter(pullRequest => isPullRequestByNpmUpdatePackage(pullRequest))
      .filter(({ body, number }) => {
        if (body === null) {
          return false
        }

        const metadata = extractPullRequestMetadata(body, number)

        if (metadata === undefined) {
          return false
        }

        const { packages } = metadata
        return packages.some(({ name }) => name === packageName)
      })
  }
}
