import sampleSize from 'lodash/sampleSize.js'
import type { OutdatedPackage } from '../../../core/OutdatedPackage.js'
import type { PackageUpdateGroup } from '../../../core/PackageUpdateGroup.js'
import { renderGroupUpdateMessage } from '../../../core/renderGroupUpdateMessage.js'
import { renderUpdateTemplate } from '../../../core/renderUpdateTemplate.js'
import type { GitRepository } from '../../../git/GitRepository.js'
import { logger } from '../../../logger/logger.js'
import type { Options } from '../../../options/Options.js'
import type { PackageManager } from '../../../package-manager/PackageManager.js'
import type { CreatedPullRequest, GitHub } from '../../GitHub.js'
import { createPullRequestBody } from './createPullRequestBody.js'

/** Identifies the dependency update and branch for a new pull request. */
export type CreatePullRequestParams = { branchName: string } & (
  { outdatedPackage: OutdatedPackage } | { group: PackageUpdateGroup }
)

interface CreatePullRequestDependencies {
  options: Pick<
    Options,
    'additionalLabels' | 'assignees' | 'assigneesSampleSize' | 'draftPr' | 'fetchInterval' |
    'fetchReleaseNotes' | 'prBodyGithubHost' | 'prBodyNotes' | 'prTitle' | 'reviewers' | 'reviewersSampleSize'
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
  const title = 'group' in params
    ? renderGroupUpdateMessage(params.group.name)
    : renderUpdateTemplate(options.prTitle, params.outdatedPackage)
  logger.debug(`title=${title}`)

  const [first, ...rest] = 'group' in params ? params.group.packages : [params.outdatedPackage]
  const body = await createPullRequestBody(first, options, packageManager, ...rest)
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

  await github.addLabels({
    ...repository,
    issueNumber: pullRequest.number,
    labels: ['npm-update-package', ...(options.additionalLabels ?? [])]
  })

  const { assignees, assigneesSampleSize, reviewers, reviewersSampleSize } = options
  if (assignees !== undefined) {
    await github.addAssignees({
      ...repository,
      issueNumber: pullRequest.number,
      assignees: assigneesSampleSize === undefined ? assignees : sampleSize(assignees, assigneesSampleSize)
    })
  }

  if (reviewers !== undefined) {
    await github.requestReviewers({
      ...repository,
      pullNumber: pullRequest.number,
      reviewers: reviewersSampleSize === undefined ? reviewers : sampleSize(reviewers, reviewersSampleSize)
    })
  }

  return pullRequest
}
