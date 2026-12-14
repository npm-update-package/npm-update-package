import type { Terminal } from '../../terminal/Terminal.js'
import { parseMinimumReleaseAge } from './parseMinimumReleaseAge.js'

const DAY_MS = 24 * 60 * 60 * 1000

/**
 * Converts the configured npm minimum release age to a publication cutoff.
 * @param terminal - The command runner for the target project.
 * @returns The latest eligible publication time in milliseconds since the Unix epoch, or `undefined` when there is no positive age requirement.
 */
export const getReleaseAgeCutoff = async (terminal: Terminal): Promise<number | undefined> => {
  const minimumReleaseAge = parseMinimumReleaseAge(await terminal.run('npm', 'config', 'get', 'min-release-age'))
  return minimumReleaseAge > 0 ? Date.now() - minimumReleaseAge * DAY_MS : undefined
}
