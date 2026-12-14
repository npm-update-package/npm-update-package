import { runCommand } from '../../terminal/runCommand.js'
import { parseMinimumReleaseAge } from './parseMinimumReleaseAge.js'

const DAY_MS = 24 * 60 * 60 * 1000

/**
 * Converts the configured npm minimum release age to a publication cutoff.
 * @returns The latest eligible publication time in milliseconds since the Unix epoch, or `undefined` when there is no positive age requirement.
 */
export const getReleaseAgeCutoff = async (): Promise<number | undefined> => {
  const minimumReleaseAge = parseMinimumReleaseAge(await runCommand('npm', 'config', 'get', 'min-release-age'))
  return minimumReleaseAge > 0 ? Date.now() - minimumReleaseAge * DAY_MS : undefined
}
