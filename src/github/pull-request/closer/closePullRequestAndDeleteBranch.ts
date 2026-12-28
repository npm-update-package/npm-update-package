import type { GitHub, PullRequest } from '../../GitHub.js'

/**
 * Closes an outdated pull request, then deletes its branch if no other PR uses it.
 * @param github - The GitHub operations for closing a pull request and deleting a branch.
 * @param pullRequest - The outdated pull request to close.
 * @param openPullRequests - All open pull requests in the repository, including those targeting other branches.
 */
export const closePullRequestAndDeleteBranch = async (
  github: Pick<GitHub, 'closePullRequest' | 'deleteBranch'>,
  pullRequest: PullRequest,
  openPullRequests: readonly PullRequest[]
): Promise<void> => {
  const owner = pullRequest.base.repo.owner.login
  const repo = pullRequest.base.repo.name
  await github.closePullRequest({ owner, repo, pullNumber: pullRequest.number })
  const branch = pullRequest.head.ref
  const isInUse = openPullRequests.some(({ number, base, head }) =>
    number !== pullRequest.number &&
    (base.ref === branch || (head.repo?.id === pullRequest.base.repo.id && head.ref === branch))
  )
  if (!isInUse) await github.deleteBranch({ owner, repo, branch })
}
