import type { PullRequest } from '../../GitHub.js'
import type { UpdatePullRequest } from './identifyUpdatePullRequests.js'

/**
 * Finds update pull requests that can be replaced without dropping updates for other packages.
 * @param pullRequests - The identified update pull requests.
 * @param packageNames - The packages included in the replacement pull request.
 * @returns The pull requests whose updates are all included in the replacement.
 */
export const findSupersededPullRequests = (pullRequests: readonly UpdatePullRequest[], packageNames: readonly string[]): PullRequest[] => {
  const names = new Set(packageNames)
  return pullRequests
    .filter(({ metadata }) => metadata.packages.every(({ name }) => names.has(name)))
    .map(({ pullRequest }) => pullRequest)
}
