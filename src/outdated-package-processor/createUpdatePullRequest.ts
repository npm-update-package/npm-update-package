import type { OutdatedPackageResult } from '../core/OutdatedPackageResult.js'
import { renderUpdateMessage } from '../core/renderUpdateMessage.js'
import type { CreatePullRequestParams } from '../github/pull-request/creator/createPullRequest.js'
import { reservePullRequestBody } from '../github/pull-request/creator/pullRequestBodyLimit.js'
import { logger } from '../logger/logger.js'
import type { CreateDependencyPullRequestDependencies } from './createDependencyPullRequest.js'
import { tryUpdateDependency } from './tryUpdateDependency.js'

/**
 * Applies updates on a temporary branch, commits the package files, and opens a pull request.
 * @param dependencies - The package manager, Git, and pull request operations.
 * @param params - The dependency or group of dependencies to describe in the pull request.
 * @param update - The operation that updates the manifest and lockfile.
 * @param afterCreate - Work to perform after opening the pull request.
 * @returns The status and first dependency of the update.
 */
export const createUpdatePullRequest = async (
  dependencies: Pick<CreateDependencyPullRequestDependencies, 'git' | 'packageManager' | 'createPullRequest'>,
  params: CreatePullRequestParams,
  update: () => Promise<void>,
  afterCreate?: () => Promise<void>
): Promise<OutdatedPackageResult> => {
  const { git, packageManager, createPullRequest } = dependencies
  const { branchName } = params
  const outdatedPackage = 'group' in params ? params.group.packages[0] : params.outdatedPackage
  const packages = 'group' in params ? params.group.packages : [outdatedPackage]
  const files = [packageManager.packageFile, packageManager.lockFile]
  await git.createBranch(branchName)
  logger.info(`${branchName} branch has created.`)

  try {
    const failure = await tryUpdateDependency(async () => {
      reservePullRequestBody('group' in params ? params.group : outdatedPackage)
      await update()
    }, outdatedPackage)
    if (failure !== undefined) {
      return failure
    }

    for (const pkg of packages) {
      logger.info(`${pkg.name} has updated from v${pkg.currentVersion.version} to v${pkg.newVersion.version}`)
    }
    await git.add(...files)
    const message = renderUpdateMessage('group' in params ? params.group : params.outdatedPackage)
    logger.trace(`message=${message}`)
    await git.commit(message)
    await git.push(branchName)
    const pullRequest = await createPullRequest(params)
    logger.trace(`pullRequest=${JSON.stringify(pullRequest)}`)
    logger.info(`Pull request for ${'group' in params ? params.group.name : outdatedPackage.name} has created. ${pullRequest.html_url}`)
    await afterCreate?.()
    return { status: 'created', outdatedPackage }
  } finally {
    await git.restore(...files)
    await git.switch('-')
    await git.removeBranch(branchName)
    logger.info(`${branchName} branch has removed.`)
  }
}
