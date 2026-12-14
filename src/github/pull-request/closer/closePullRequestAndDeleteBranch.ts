import type { GitHub, PullRequest } from '../../GitHub.js'

/**
 * Closes an outdated pull request, then deletes its branch.
 * @param github - The GitHub operations for closing a pull request and deleting a branch.
 * @param pullRequest - The outdated pull request to close.
 */
export const closePullRequestAndDeleteBranch = async (
  github: Pick<GitHub, 'closePullRequest' | 'deleteBranch'>,
  pullRequest: PullRequest
): Promise<void> => {
  const owner = pullRequest.base.repo.owner.login
  const repo = pullRequest.base.repo.name
  await github.closePullRequest({ owner, repo, pullNumber: pullRequest.number })
  await github.deleteBranch({ owner, repo, branch: pullRequest.head.ref })
}
