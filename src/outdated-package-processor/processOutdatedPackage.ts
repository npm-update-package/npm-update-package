import type { OutdatedPackage } from '../core/OutdatedPackage.js'
import type { OutdatedPackageResult } from '../core/OutdatedPackageResult.js'
import { createBranchName } from '../git/createBranchName.js'
import type { Branch, PullRequest } from '../github/GitHub.js'
import { findPullRequestsByPackageName } from '../github/pull-request/finder/findPullRequestsByPackageName.js'
import { findSupersededPullRequests } from '../github/pull-request/finder/findSupersededPullRequests.js'
import { logger } from '../logger/logger.js'
import {
  createDependencyPullRequest,
  type CreateDependencyPullRequestDependencies
} from './createDependencyPullRequest.js'
import { OutdatedPullRequestStrategy } from './OutdatedPullRequestStrategy.js'

export interface ProcessOutdatedPackageDependencies extends CreateDependencyPullRequestDependencies {
  branches: readonly Branch[]
  pullRequests: readonly PullRequest[]
  closePullRequests: (pullRequests: readonly PullRequest[]) => Promise<void>
}

/**
 * Processes one dependency using the selected strategy for existing pull requests.
 * @param outdatedPackage - The dependency update to process.
 * @param strategy - How to handle open pull requests for the dependency.
 * @param dependencies - The operations used to find, create, and close dependency pull requests.
 * @returns The outcome for the dependency update.
 */
export const processOutdatedPackage = async (
  outdatedPackage: OutdatedPackage,
  strategy: OutdatedPullRequestStrategy,
  dependencies: ProcessOutdatedPackageDependencies
): Promise<OutdatedPackageResult> => {
  const { branches, pullRequests, closePullRequests } = dependencies
  const branchName = createBranchName(outdatedPackage)
  logger.trace(`branchName=${branchName}`)

  if (branches.some(({ name }) => name === branchName)) {
    logger.info(`Skip ${outdatedPackage.name} because ${branchName} branch already exists on remote.`)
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
  return await createDependencyPullRequest(dependencies, outdatedPackage, branchName, afterCreate)
}
