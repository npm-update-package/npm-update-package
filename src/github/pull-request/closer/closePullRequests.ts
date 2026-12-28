import { logger } from '../../../logger/logger.js'
import type { GitHub, PullRequest } from '../../GitHub.js'
import { closePullRequestAndDeleteBranch } from './closePullRequestAndDeleteBranch.js'

/**
 * Closes outdated pull requests and removes their unused branches concurrently.
 * @param github - The GitHub operations used to close the pull requests and delete their branches.
 * @param pullRequests - The outdated pull requests to close.
 * @param openPullRequests - All open pull requests in the repository.
 */
export const closePullRequests = async (
  github: Pick<GitHub, 'closePullRequest' | 'deleteBranch'>,
  pullRequests: readonly PullRequest[],
  openPullRequests: readonly PullRequest[]
): Promise<void> => {
  await Promise.all(pullRequests.map(async pullRequest => {
    await closePullRequestAndDeleteBranch(github, pullRequest, openPullRequests)
    logger.info(`Pull request #${pullRequest.number} has closed. ${pullRequest.html_url}`)
  }))
}
