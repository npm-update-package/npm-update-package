import type { OutdatedPackageResult } from '../core/OutdatedPackageResult.js'
import type { PackageUpdateGroup } from '../core/PackageUpdateGroup.js'
import { renderGroupUpdateMessage } from '../core/renderGroupUpdateMessage.js'
import { createGroupBranchName } from '../git/createGroupBranchName.js'
import { findPullRequestsByPackageName } from '../github/pull-request/finder/findPullRequestsByPackageName.js'
import { findSupersededPullRequests } from '../github/pull-request/finder/findSupersededPullRequests.js'
import { logger } from '../logger/logger.js'
import { createUpdatePullRequest } from './createUpdatePullRequest.js'
import { OutdatedPullRequestStrategy } from './OutdatedPullRequestStrategy.js'
import type { ProcessOutdatedPackageDependencies } from './processOutdatedPackage.js'

/**
 * Creates one pull request for all updates in a configured group.
 * @param group - The name and selected updates.
 * @param strategy - How to handle existing pull requests.
 * @param dependencies - The operations used to find, create, and close pull requests.
 * @param update - The operation that applies all the updates together.
 * @returns The outcome for each package in the group.
 */
export const processOutdatedGroup = async (
  group: PackageUpdateGroup,
  strategy: OutdatedPullRequestStrategy,
  dependencies: ProcessOutdatedPackageDependencies,
  update: () => Promise<void>
): Promise<OutdatedPackageResult[]> => {
  const { branches, pullRequests, closePullRequests } = dependencies
  const branchName = createGroupBranchName(group)
  const names = group.packages.map(({ name }) => name)
  if (branches.some(({ name }) => name === branchName)) {
    logger.info(`Skip group ${group.name} because ${branchName} branch already exists on remote.`)
    return group.packages.map(outdatedPackage => ({ status: 'skipped', outdatedPackage }))
  }
  if (strategy === OutdatedPullRequestStrategy.Skip &&
    names.some(name => findPullRequestsByPackageName(pullRequests, name).length > 0)) {
    logger.info(`Skip group ${group.name} because outdated pull requests exist.`)
    return group.packages.map(outdatedPackage => ({ status: 'skipped', outdatedPackage }))
  }

  const afterCreate = strategy === OutdatedPullRequestStrategy.Recreate
    ? async () => { await closePullRequests(findSupersededPullRequests(pullRequests, names)) }
    : undefined
  const result = await createUpdatePullRequest(dependencies, { group, branchName }, renderGroupUpdateMessage(group.name), update, afterCreate)
  return group.packages.map(outdatedPackage => ({ ...result, outdatedPackage }))
}
