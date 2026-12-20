import type { PullRequest } from '../../GitHub.js'
import type { UpdatePullRequest } from './identifyUpdatePullRequests.js'

/**
 * Finds tracked update pull requests whose metadata includes the dependency.
 * @param pullRequests - The identified update pull requests.
 * @param packageName - The dependency name to look up.
 * @returns The matching pull requests in the original order.
 */
export const findPullRequestsByPackageName = (pullRequests: readonly UpdatePullRequest[], packageName: string): PullRequest[] => {
  return pullRequests
    .filter(({ metadata }) => metadata.packages.some(({ name }) => name === packageName))
    .map(({ pullRequest }) => pullRequest)
}
