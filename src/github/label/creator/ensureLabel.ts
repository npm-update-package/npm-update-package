import type { GitRepository } from '../../../git/GitRepository.js'
import { logger } from '../../../logger/logger.js'
import { isNotFoundError } from '../../errors/NotFoundError.js'
import type { GitHub, Label } from '../../GitHub.js'

export interface LabelOptions {
  name: string
  description?: string
  color?: string
}

/**
 * Creates a repository label if GitHub reports that it is missing.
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
  let label: Label | undefined
  try {
    label = await github.fetchLabel({ ...repository, name })
  } catch (error) {
    if (!isNotFoundError(error)) {
      throw error
    }

    logger.warn(error)
  }

  if (label !== undefined) {
    logger.info(`Skip creating ${name} label because it already exists.`)
    return
  }

  await github.createLabel({ ...repository, name, description, color })
  logger.info(`${name} label has created.`)
}
