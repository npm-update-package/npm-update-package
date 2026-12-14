import { URL } from 'node:url'
import gh from 'parse-github-url'
import type { GitRepository } from './GitRepository.js'

const HOST_GITHUB = 'github.com'

/**
 * Parses a repository reference and normalizes its URL to HTTPS.
 * @param repository - The repository reference to parse.
 * @returns The parsed repository, or `undefined` when the reference is unsupported.
 * @example Valid strings
 * - `<owner>/<repo>`
 * - `github:<owner>/<repo>`
 * - `https://<host>/<owner>/<repo>`
 * - `https://<host>/<owner>/<repo>.git`
 * - `git://<host>/<owner>/<repo>`
 * - `git://<host>/<owner>/<repo>.git`
 * - `git+https://<host>/<owner>/<repo>`
 * - `git+https://<host>/<owner>/<repo>.git`
 * - `git+ssh://<host>/<owner>/<repo>`
 * - `git+ssh://<host>/<owner>/<repo>.git`
 * - `git@<host>:<owner>/<repo>`
 * - `git@<host>:<owner>/<repo>.git`
 */
export const parseGitRepository = (repository: string): GitRepository | undefined => {
  const result = gh(repository)

  if (result === null) {
    return undefined
  }

  const {
    protocol,
    owner,
    name
  } = result

  if (owner === null || name === null) {
    return undefined
  }

  const host = protocol === 'github:' ? HOST_GITHUB : String(result.host)

  if (!host.includes('.')) {
    return undefined
  }

  return {
    url: new URL(`https://${host}/${owner}/${name}`),
    owner,
    name,
    isGitHub: host === HOST_GITHUB
  }
}
