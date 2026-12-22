import sampleSize from 'lodash/sampleSize.js'
import type { OutdatedPackage } from '../../../core/OutdatedPackage.js'
import type { PackageUpdateGroup } from '../../../core/PackageUpdateGroup.js'
import { renderUpdateMessage } from '../../../core/renderUpdateMessage.js'
import type { GitRepository } from '../../../git/GitRepository.js'
import { logger } from '../../../logger/logger.js'
import type { Options } from '../../../options/Options.js'
import type { PackageManager } from '../../../package-manager/PackageManager.js'
import type { CreatedPullRequest, GitHub } from '../../GitHub.js'
import { createPullRequestBody } from './createPullRequestBody.js'

/**
 * Removes a leading at sign and deduplicates nonempty, case-sensitive logins before sampling.
 * @param candidates - Logins for one role.
 * @param size - Number of users to sample, or undefined for all users.
 * @returns The selected logins.
 */
const selectUsers = (candidates: readonly string[], size: number | undefined): string[] => {
  const logins = candidates
    .map(login => login.startsWith('@') ? login.slice(1) : login)
    .filter(login => login.length > 0)
  const users = [...new Set(logins)]
  return size === undefined ? users : sampleSize(users, size)
}

/** Identifies the dependency update and branch for a new pull request. */
export type CreatePullRequestParams = { branchName: string } & (
  { outdatedPackage: OutdatedPackage } | { group: PackageUpdateGroup }
)

interface CreatePullRequestDependencies {
  options: Pick<
    Options,
    'assignees' | 'assigneesSampleSize' | 'draftPr' |
    'fetchChangeLogs' | 'labels' | 'prBodyGithubHost' | 'prBodyNotes' | 'reviewers' | 'reviewersSampleSize'
  >
  github: Pick<GitHub, 'createPullRequest' | 'addLabels' | 'addAssignees' | 'requestReviewers'>
  gitRepo: Pick<GitRepository, 'owner' | 'name'>
  baseBranch: string
  packageManager: Pick<PackageManager, 'getVersions'>
}

/**
 * Creates a dependency update pull request and applies its labels and assignments.
 * @param dependencies - The repository, default branch, GitHub client, package manager, and PR settings.
 * @param params - The dependency update and the branch containing its changes.
 * @returns The created pull request.
 */
export const createPullRequest = async (
  dependencies: CreatePullRequestDependencies,
  params: CreatePullRequestParams
): Promise<CreatedPullRequest> => {
  const { options, github, gitRepo, baseBranch, packageManager } = dependencies
  const { branchName } = params
  const update = 'group' in params ? params.group : params.outdatedPackage
  const title = renderUpdateMessage(update)
  logger.debug(`title=${title}`)

  const body = await createPullRequestBody(update, options, packageManager)
  logger.debug(`body=${body}`)

  const repository = { owner: gitRepo.owner, repo: gitRepo.name }
  const pullRequest = await github.createPullRequest({
    ...repository,
    baseBranch,
    headBranch: branchName,
    title,
    body,
    draft: options.draftPr
  })
  logger.debug(`pullRequest=${JSON.stringify(pullRequest)}`)

  // A failed follow-up must not prevent other requests or hide a successfully created PR.
  const tryApply = async (action: string, apply: () => Promise<void>): Promise<void> => {
    try {
      await apply()
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error)
      logger.warn(`Could not ${action} for ${repository.owner}/${repository.repo}#${pullRequest.number}. ${reason}`)
    }
  }

  if (options.labels.length > 0) {
    await tryApply('add labels', async () => {
      await github.addLabels({ ...repository, issueNumber: pullRequest.number, labels: options.labels })
    })
  }

  const assignees = selectUsers(options.assignees ?? [], options.assigneesSampleSize)
  if (assignees.length > 0) {
    await tryApply('set assignees', async () => {
      await github.addAssignees({ ...repository, issueNumber: pullRequest.number, assignees })
    })
  }

  const reviewers = selectUsers(options.reviewers ?? [], options.reviewersSampleSize)
  if (reviewers.length > 0) {
    await tryApply('request reviews', async () => {
      await github.requestReviewers({ ...repository, pullNumber: pullRequest.number, reviewers })
    })
  }

  return pullRequest
}
