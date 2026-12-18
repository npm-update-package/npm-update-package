import type { OutdatedPackage } from '../core/OutdatedPackage.js'
import type { OutdatedPackageResult } from '../core/OutdatedPackageResult.js'
import { renderUpdateTemplate } from '../core/renderUpdateTemplate.js'
import type { Git } from '../git/Git.js'
import type { CreatedPullRequest } from '../github/GitHub.js'
import type { CreatePullRequestParams } from '../github/pull-request/creator/createPullRequest.js'
import type { PackageManager } from '../package-manager/PackageManager.js'
import { createUpdatePullRequest } from './createUpdatePullRequest.js'

/** The dependencies needed to open a pull request for a package update. */
export interface CreateDependencyPullRequestDependencies {
  git: Git
  packageManager: PackageManager
  createPullRequest: (params: CreatePullRequestParams) => Promise<CreatedPullRequest>
  commitMessageTemplate: string
  updateDependency: (outdatedPackage: OutdatedPackage) => Promise<void>
}

/**
 * Updates the dependency, commits the package files, and opens a pull request from a temporary local branch.
 * @remarks After creating the local branch, attempts to restore the original checkout even if the update fails.
 * @param dependencies - The package manager, Git, and pull request operations.
 * @param outdatedPackage - The dependency update to apply.
 * @param branchName - The branch name to create locally and push to origin.
 * @param afterCreate - Work to perform after opening the pull request and before branch cleanup.
 * @returns The result of opening the pull request or a failure while updating the dependency.
 */
export const createDependencyPullRequest = async (
  dependencies: CreateDependencyPullRequestDependencies,
  outdatedPackage: OutdatedPackage,
  branchName: string,
  afterCreate?: () => Promise<void>
): Promise<OutdatedPackageResult> => {
  const message = renderUpdateTemplate(dependencies.commitMessageTemplate, outdatedPackage)
  return await createUpdatePullRequest(dependencies, { outdatedPackage, branchName }, message,
    async () => await dependencies.updateDependency(outdatedPackage), afterCreate)
}
