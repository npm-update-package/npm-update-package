import { valid } from 'semver'

const markerPrefix = 'npm-update-package-pr: '

export interface PendingPullRequestUpdate {
  pullNumber: string
  from: string
  to: string
}

/**
 * Creates the commit marker used to repair a PR edit after its branch has been pushed.
 * @param pullNumber - The pull request to edit.
 * @param from - The current dependency version on the base branch.
 * @param to - The proposed dependency version.
 * @returns The marker to append to the commit message.
 */
export const createPendingPullRequestUpdate = (pullNumber: number, from: string, to: string): string =>
  `${markerPrefix}${pullNumber} ${from} ${to}`

/**
 * Reads a pending PR update from the last line of a commit message.
 * @param message - The commit message.
 * @returns The marker contents, or undefined if no valid marker is present.
 */
export const parsePendingPullRequestUpdate = (message: string): PendingPullRequestUpdate | undefined => {
  const line = message.split('\n').at(-1)
  if (line?.startsWith(markerPrefix) !== true) {
    return undefined
  }
  const [pullNumber = '', from = '', to = '', extra] = line.slice(markerPrefix.length).split(' ', 4)
  return extra === undefined && /^\d+$/.test(pullNumber) && valid(from) !== null && valid(to) !== null
    ? { pullNumber, from, to }
    : undefined
}
