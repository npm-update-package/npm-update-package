import type { PullRequest } from '../../GitHub.js'
import { extractPullRequestMetadata } from '../metadata/extractPullRequestMetadata.js'

/**
 * Finds update pull requests that can be replaced without dropping updates for other packages.
 * @param pullRequests - The open pull requests.
 * @param packageNames - The packages included in the replacement pull request.
 * @returns The pull requests whose updates are all included in the replacement.
 */
export const findSupersededPullRequests = (pullRequests: readonly PullRequest[], packageNames: readonly string[]): PullRequest[] => {
  const names = new Set(packageNames)
  return pullRequests.filter(({ body, labels }) => {
    if (body === null || labels.every(({ name }) => name !== 'npm-update-package')) {
      return false
    }
    const metadata = extractPullRequestMetadata(body)
    return metadata !== undefined && metadata.packages.length > 0 && metadata.packages.every(({ name }) => names.has(name))
  })
}
