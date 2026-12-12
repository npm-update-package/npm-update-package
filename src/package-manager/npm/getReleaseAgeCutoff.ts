import type { Terminal } from '../../terminal/Terminal.js'
import { parseMinimumReleaseAge } from './parseMinimumReleaseAge.js'

const DAY_MS = 24 * 60 * 60 * 1000

export const getReleaseAgeCutoff = async (terminal: Terminal): Promise<number | undefined> => {
  const minimumReleaseAge = parseMinimumReleaseAge(await terminal.run('npm', 'config', 'get', 'min-release-age'))
  return minimumReleaseAge > 0 ? Date.now() - minimumReleaseAge * DAY_MS : undefined
}
