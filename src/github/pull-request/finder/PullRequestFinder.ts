import type { OutdatedPackage } from '../../../core/OutdatedPackage.js'
import type { PullRequest } from '../../GitHub.js'
import { extractPullRequestMetadata } from '../metadata/extractPullRequestMetadata.js'
import { isPullRequestByNpmUpdatePackage } from './isPullRequestByNpmUpdatePackage.js'

export class PullRequestFinder {
  constructor (private readonly pullRequests: PullRequest[]) {}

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
   * @returns Whether a matching pull request has a recorded head commit.
   */
  hasUpdateForVersion (baseBranch: string, outdatedPackage: OutdatedPackage): boolean {
    const { name, newVersion } = outdatedPackage
    return this.findOpenByBranchPrefix(baseBranch, `npm-update-package/${name}/`).some(pullRequest => {
      if (!isPullRequestByNpmUpdatePackage(pullRequest) || pullRequest.body === null) {
        return false
      }
      const metadata = extractPullRequestMetadata(pullRequest.body, pullRequest.number)
      return metadata?.headSha !== undefined && metadata.packages.some(pkg =>
        pkg.name === name && pkg.newVersion === newVersion.version
      )
    })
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
