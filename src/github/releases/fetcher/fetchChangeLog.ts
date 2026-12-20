import type { GitRepository } from '../../../git/GitRepository.js'
import { parseChangeLog } from './parseChangeLog.js'

/**
 * Reads the root changelog on the default branch, without sending repository credentials.
 * @param gitRepo - The dependency's public GitHub repository.
 * @returns Version notes, or an empty map when the optional file cannot be read.
 */
export const fetchChangeLog = async (gitRepo: GitRepository): Promise<Map<string, string>> => {
  const url = `https://raw.githubusercontent.com/${gitRepo.owner}/${gitRepo.name}/HEAD/CHANGELOG.md`
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(10000) })
    if (response.ok && response.body !== null) {
      const decoder = new TextDecoder()
      let markdown = ''
      const reader = response.body.getReader()
      while (true) {
        const { done, value: chunk } = await reader.read()
        if (done) break
        markdown += decoder.decode(chunk, { stream: true })
        if (markdown.length > 1000000) {
          await reader.cancel()
          return new Map()
        }
      }
      return await parseChangeLog(markdown + decoder.decode())
    }
  } catch {
    // Missing or malformed changelogs must not prevent PR creation.
  }
  return new Map()
}
