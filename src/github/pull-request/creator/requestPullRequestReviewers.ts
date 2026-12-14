import sampleSize from 'lodash/sampleSize.js'
import type { GitRepository } from '../../../git/GitRepository.js'
import type { GitHub } from '../../GitHub.js'

interface PullRequestReviewerParams {
  pullNumber: number
  reviewers: string[]
  size?: number | undefined
}

/**
 * Requests reviewers for a pull request, with optional random sampling.
 * @param github - The GitHub operation for updating the pull request.
 * @param gitRepo - The repository containing the pull request.
 * @param params - The pull request number, candidates, and optional sample size.
 */
export const requestPullRequestReviewers = async (
  github: Pick<GitHub, 'requestReviewers'>,
  gitRepo: Pick<GitRepository, 'owner' | 'name'>,
  params: PullRequestReviewerParams
): Promise<void> => {
  const { pullNumber, reviewers, size } = params
  await github.requestReviewers({
    owner: gitRepo.owner,
    repo: gitRepo.name,
    pullNumber,
    reviewers: size === undefined ? reviewers : sampleSize(reviewers, size)
  })
}
