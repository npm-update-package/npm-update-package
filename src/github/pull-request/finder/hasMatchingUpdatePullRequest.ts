import type { OutdatedPackage } from '../../../core/OutdatedPackage.js'
import type { UpdatePullRequest } from './identifyUpdatePullRequests.js'

/**
 * Checks whether a pull request for the same update targets is already open.
 * @param pullRequests - The identified update pull requests.
 * @param packages - The updates to look up.
 * @param groupName - The group name when the update is grouped.
 * @returns Whether a matching update pull request exists.
 */
export const hasMatchingUpdatePullRequest = (
  pullRequests: readonly UpdatePullRequest[],
  packages: readonly OutdatedPackage[],
  groupName?: string
): boolean => {
  const versions = new Map(packages.map(({ name, newVersion }) => [name, newVersion.version]))
  return pullRequests.some(({ metadata }) =>
    metadata.groupName === groupName &&
    metadata.packages.length === versions.size &&
    metadata.packages.every(({ name, newVersion }) => versions.get(name) === newVersion)
  )
}
