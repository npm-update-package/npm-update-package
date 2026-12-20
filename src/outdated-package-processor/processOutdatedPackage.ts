import type { OutdatedPackage } from '../core/OutdatedPackage.js'
import type { OutdatedPackageResult } from '../core/OutdatedPackageResult.js'
import { createBranchName } from '../git/createBranchName.js'
import { selectUpdateBranchName } from '../git/selectUpdateBranchName.js'
import type { Branch, PullRequest } from '../github/GitHub.js'
import { findPullRequestsByPackageName } from '../github/pull-request/finder/findPullRequestsByPackageName.js'
import { findSupersededPullRequests } from '../github/pull-request/finder/findSupersededPullRequests.js'
import { hasMatchingUpdatePullRequest } from '../github/pull-request/finder/hasMatchingUpdatePullRequest.js'
import type { UpdatePullRequest } from '../github/pull-request/finder/identifyUpdatePullRequests.js'
import { logger } from '../logger/logger.js'
import {
  createDependencyPullRequest,
  type CreateDependencyPullRequestDependencies
} from './createDependencyPullRequest.js'
import { OutdatedPullRequestStrategy } from './OutdatedPullRequestStrategy.js'

export interface ProcessOutdatedPackageDependencies extends CreateDependencyPullRequestDependencies {
  branches: readonly Branch[]
  pullRequests: readonly UpdatePullRequest[]
  closePullRequests: (pullRequests: readonly PullRequest[]) => Promise<void>
}

/**
 * Processes one dependency using the selected strategy for existing pull requests.
 * @param outdatedPackage - The dependency update to process.
 * @param strategy - How to handle open pull requests for the dependency.
 * @param dependencies - The operations used to find, create, and close dependency pull requests.
 * @param createdBranches - The update branches created earlier in the same run.
 * @returns The outcome for the dependency update.
 */
export const processOutdatedPackage = async (
  outdatedPackage: OutdatedPackage,
  strategy: OutdatedPullRequestStrategy,
  dependencies: ProcessOutdatedPackageDependencies,
  createdBranches = new Set<string>()
): Promise<OutdatedPackageResult> => {
  const { branches, pullRequests, closePullRequests } = dependencies
  const occupied = new Set([...branches.map(({ name }) => name), ...createdBranches])
  const branchName = selectUpdateBranchName(occupied, createBranchName(outdatedPackage), createBranchName(outdatedPackage, true))
  logger.trace(`branchName=${branchName}`)

  if (branchName === undefined || hasMatchingUpdatePullRequest(pullRequests, [outdatedPackage])) {
    logger.info(`Skip ${outdatedPackage.name} because its update is already tracked or its branch is occupied.`)
    return { status: 'skipped', outdatedPackage }
  }

  if (strategy === OutdatedPullRequestStrategy.Skip) {
    const matchingPullRequests = findPullRequestsByPackageName(pullRequests, outdatedPackage.name)
    logger.trace(`pullRequests=${JSON.stringify(matchingPullRequests)}`)
    if (matchingPullRequests.length > 0) {
      logger.info(`Skip ${outdatedPackage.name} because outdated pull requests exist.`)
      return { status: 'skipped', outdatedPackage }
    }
  }

  const afterCreate = strategy === OutdatedPullRequestStrategy.Recreate
    ? async () => {
      const matchingPullRequests = findSupersededPullRequests(pullRequests, [outdatedPackage.name])
      logger.trace(`pullRequests=${JSON.stringify(matchingPullRequests)}`)
      await closePullRequests(matchingPullRequests)
    }
    : undefined
  const result = await createDependencyPullRequest(dependencies, outdatedPackage, branchName, afterCreate)
  if (result.status === 'created') {
    createdBranches.add(branchName)
  }
  return result
}
