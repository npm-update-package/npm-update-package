import type { GitRepository } from '../../../git/GitRepository.js'
import { logger } from '../../../logger/logger.js'
import { isNotFoundError } from '../../errors/isNotFoundError.js'
import type { GitHub } from '../../GitHub.js'

export interface LabelOptions {
  name: string
  description?: string
  color?: string
}

/**
 * Creates a repository label if GitHub reports that it is missing. Failures only produce warnings.
 * @param github - The GitHub operations for reading and creating labels.
 * @param gitRepo - The repository containing the label.
 * @param labelOptions - The label name, description, and color.
 */
export const ensureLabel = async (
  github: Pick<GitHub, 'fetchLabel' | 'createLabel'>,
  gitRepo: Pick<GitRepository, 'owner' | 'name'>,
  labelOptions: LabelOptions
): Promise<void> => {
  const { name, description, color } = labelOptions
  const repository = { owner: gitRepo.owner, repo: gitRepo.name }
  const warn = (action: string, error: unknown): void => {
    const reason = error instanceof Error ? error.message : String(error)
    logger.warn(`Could not ${action} label ${name} for ${repository.owner}/${repository.repo}. ${reason}`)
  }

  try {
    await github.fetchLabel({ ...repository, name })
    logger.info(`Skip creating ${name} label because it already exists.`)
    return
  } catch (error) {
    if (!isNotFoundError(error)) {
      warn('check', error)
      return
    }
  }

  try {
    await github.createLabel({ ...repository, name, description, color })
    logger.info(`Created label ${name}.`)
  } catch (error) {
    warn('create', error)
  }
}
