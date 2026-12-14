import type { PullRequest } from '../../GitHub.js'
import { extractPullRequestMetadata } from '../metadata/extractPullRequestMetadata.js'
import { isPullRequestByNpmUpdatePackage } from './isPullRequestByNpmUpdatePackage.js'

/**
 * Finds tracked update pull requests whose metadata includes the dependency.
 * @param pullRequests - The pull requests already fetched from GitHub.
 * @param packageName - The dependency name to look up.
 * @returns The matching pull requests in the original order.
 */
export const findPullRequestsByPackageName = (pullRequests: readonly PullRequest[], packageName: string): PullRequest[] => {
  return pullRequests
    .filter(pullRequest => isPullRequestByNpmUpdatePackage(pullRequest))
    .filter(({ body }) => {
      if (body === null) {
        return false
      }

      const metadata = extractPullRequestMetadata(body)
      return metadata?.packages.some(({ name }) => name === packageName) ?? false
    })
}
