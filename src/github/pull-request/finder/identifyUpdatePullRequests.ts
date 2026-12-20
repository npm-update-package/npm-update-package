import { valid } from 'semver'
import { createBranchName, updateBranchPrefix } from '../../../git/createBranchName.js'
import { createGroupBranchName } from '../../../git/createGroupBranchName.js'
import type { PullRequest } from '../../GitHub.js'
import { extractPullRequestMetadata } from '../metadata/extractPullRequestMetadata.js'
import type { PullRequestMetadata } from '../metadata/PullRequestMetadata.js'

export interface UpdatePullRequest {
  pullRequest: PullRequest
  metadata: PullRequestMetadata
}

/**
 * Verifies the generated branch name before a PR can be replaced and its branch deleted.
 * @param ref - The head branch of the pull request.
 * @param metadata - Updates recorded in its body.
 * @returns Whether the branch matches the individual or grouped update, including its optional hash.
 */
const isUpdateBranch = (ref: string, metadata: PullRequestMetadata): boolean => {
  const { groupName, packages } = metadata
  const targets = packages.map(({ name, newVersion }) => ({ name, newVersion: { version: newVersion } }))
  const [target] = targets
  if (target === undefined ||
    new Set(packages.map(pkg => pkg.name)).size !== packages.length ||
    packages.some(pkg => !pkg.name.trim() || !valid(pkg.currentVersion) || !valid(pkg.newVersion))) {
    return false
  }
  if (groupName !== undefined) {
    const group = { name: groupName, packages: targets }
    return groupName.trim() !== '' && (ref === createGroupBranchName(group) || ref === createGroupBranchName(group, true))
  }
  return packages.length === 1 && (ref === createBranchName(target) || ref === createBranchName(target, true))
}

/**
 * Reads metadata once per candidate, independent of the labels on the pull request.
 * @param pullRequests - Open pull requests from GitHub.
 * @returns Same-repository updates with matching branch names and metadata.
 */
export const identifyUpdatePullRequests = (pullRequests: readonly PullRequest[]): UpdatePullRequest[] => {
  const updates: UpdatePullRequest[] = []
  for (const pullRequest of pullRequests) {
    const { head, base, body } = pullRequest
    if (body === null || head.repo?.id !== base.repo.id || !head.ref.startsWith(updateBranchPrefix)) continue
    const metadata = extractPullRequestMetadata(body)
    if (metadata !== undefined && isUpdateBranch(head.ref, metadata)) {
      updates.push({ pullRequest, metadata })
    }
  }
  return updates
}
