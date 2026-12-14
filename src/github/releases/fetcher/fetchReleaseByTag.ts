import type { GitRepository } from '../../../git/GitRepository.js'
import type { Release } from '../Release.js'

/**
 * Checks whether a GitHub release exists for a tag.
 * @param gitRepo - The dependency's repository.
 * @param tag - The Git tag to check.
 * @returns The release link if GitHub returned a successful response.
 */
export const fetchReleaseByTag = async (gitRepo: GitRepository, tag: string): Promise<Release | undefined> => {
  const url = `${gitRepo.url.toString()}/releases/tag/${tag}`
  const response = await fetch(url)
  return response.ok ? { tag, url } : undefined
}
