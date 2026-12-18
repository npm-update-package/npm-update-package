import type { OutdatedPackage } from '../../../core/OutdatedPackage.js'
import type { PullRequest } from '../../GitHub.js'
import { extractPullRequestMetadata } from '../metadata/extractPullRequestMetadata.js'

/**
 * Checks whether a pull request for the same update targets is already open.
 * @param pullRequests - The open pull requests.
 * @param packages - The updates to look up.
 * @param groupName - The group name when the update is grouped.
 * @returns Whether a matching update pull request exists.
 */
export const hasMatchingUpdatePullRequest = (
  pullRequests: readonly PullRequest[],
  packages: readonly OutdatedPackage[],
  groupName?: string
): boolean => {
  const versions = new Map(packages.map(({ name, newVersion }) => [name, newVersion.version]))
  return pullRequests.some(({ body, labels }) => {
    if (body === null || labels.every(({ name }) => name !== 'npm-update-package')) {
      return false
    }
    const metadata = extractPullRequestMetadata(body)
    return metadata !== undefined && metadata.groupName === groupName &&
      metadata.packages.length === versions.size &&
      metadata.packages.every(({ name, newVersion }) => versions.get(name) === newVersion)
  })
}
