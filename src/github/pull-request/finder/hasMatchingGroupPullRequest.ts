import type { PackageUpdateGroup } from '../../../core/PackageUpdateGroup.js'
import type { PullRequest } from '../../GitHub.js'
import { extractPullRequestMetadata } from '../metadata/extractPullRequestMetadata.js'

/**
 * Checks whether a pull request for the same group and target versions is already open.
 * @param pullRequests - The open pull requests.
 * @param group - The proposed group update.
 * @returns Whether a matching update pull request exists.
 */
export const hasMatchingGroupPullRequest = (pullRequests: readonly PullRequest[], group: PackageUpdateGroup): boolean => {
  const versions = new Map(group.packages.map(({ name, newVersion }) => [name, newVersion.version]))
  return pullRequests.some(({ body, labels }) => {
    if (body === null || labels.every(({ name }) => name !== 'npm-update-package')) {
      return false
    }
    const metadata = extractPullRequestMetadata(body)
    return metadata?.groupName === group.name &&
      metadata.packages.length === versions.size &&
      metadata.packages.every(({ name, newVersion }) => versions.get(name) === newVersion)
  })
}
