import sampleSize from 'lodash/sampleSize.js'
import type { GitRepository } from '../../../git/GitRepository.js'
import type { GitHub } from '../../GitHub.js'

interface PullRequestAssigneeParams {
  issueNumber: number
  assignees: string[]
  size?: number | undefined
}

/**
 * Adds assignees to a pull request, with optional random sampling.
 * @param github - The GitHub operation for updating the pull request.
 * @param gitRepo - The repository containing the pull request.
 * @param params - The pull request number, candidates, and optional sample size.
 */
export const addPullRequestAssignees = async (
  github: Pick<GitHub, 'addAssignees'>,
  gitRepo: Pick<GitRepository, 'owner' | 'name'>,
  params: PullRequestAssigneeParams
): Promise<void> => {
  const { issueNumber, assignees, size } = params
  await github.addAssignees({
    owner: gitRepo.owner,
    repo: gitRepo.name,
    issueNumber,
    assignees: size === undefined ? assignees : sampleSize(assignees, size)
  })
}
