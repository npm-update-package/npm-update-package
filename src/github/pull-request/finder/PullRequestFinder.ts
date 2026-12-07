import type { PullRequest } from '../../GitHub.js'
import { extractPullRequestMetadata } from '../metadata/extractPullRequestMetadata.js'
import { isPullRequestByNpmUpdatePackage } from './isPullRequestByNpmUpdatePackage.js'

export class PullRequestFinder {
  constructor (private readonly pullRequests: PullRequest[]) {}

  findOpenByBranchPrefix (baseBranch: string, prefix: string): PullRequest[] {
    return this.pullRequests.filter(pullRequest =>
      pullRequest.state === 'open' && pullRequest.base.ref === baseBranch &&
      pullRequest.head.repo?.id === pullRequest.base.repo.id && pullRequest.head.ref.startsWith(prefix)
    )
  }

  findByPackageName (packageName: string): PullRequest[] {
    return this.pullRequests
      .filter(pullRequest => isPullRequestByNpmUpdatePackage(pullRequest))
      .filter(({ body }) => {
        if (body === null) {
          return false
        }

        const metadata = extractPullRequestMetadata(body)

        if (metadata === undefined) {
          return false
        }

        const { packages } = metadata
        return packages.some(({ name }) => name === packageName)
      })
  }
}
