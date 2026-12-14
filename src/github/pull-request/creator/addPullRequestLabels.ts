import type { GitRepository } from '../../../git/GitRepository.js'
import type { GitHub } from '../../GitHub.js'

const DEFAULT_LABELS = ['npm-update-package']

/**
 * Adds the bot label and configured extra labels to a pull request.
 * @param github - The GitHub operation for applying labels.
 * @param gitRepo - The repository containing the pull request.
 * @param issueNumber - The pull request's issue number.
 * @param additionalLabels - Extra labels to apply alongside the bot label.
 */
export const addPullRequestLabels = async (
  github: Pick<GitHub, 'addLabels'>,
  gitRepo: Pick<GitRepository, 'owner' | 'name'>,
  issueNumber: number,
  additionalLabels?: string[]
): Promise<void> => {
  const labels = additionalLabels === undefined ? DEFAULT_LABELS : [...DEFAULT_LABELS, ...additionalLabels]
  await github.addLabels({
    owner: gitRepo.owner,
    repo: gitRepo.name,
    issueNumber,
    labels
  })
}
