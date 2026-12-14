import type { URL } from 'node:url'

/** The data parsed from a Git repository reference. */
export interface GitRepository {
  readonly url: URL
  readonly owner: string
  readonly name: string
  readonly isGitHub: boolean
}
