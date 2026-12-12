import { rsort } from 'semver'
import { isReleaseDeprecated } from '../package-manager/npm/isReleaseDeprecated.js'
import { readReleaseTimes } from '../package-manager/npm/readReleaseTimes.js'
import type { Terminal } from '../terminal/Terminal.js'

export const findEligibleRelease = async (
  terminal: Terminal,
  name: string,
  versions: string[],
  cutoff: number | undefined
): Promise<string | undefined> => {
  const releaseTimes = cutoff === undefined ? {} : await readReleaseTimes(terminal, name)
  for (const version of rsort(versions)) {
    const isOldEnough = cutoff === undefined || Date.parse(releaseTimes[version] ?? '') <= cutoff
    if (isOldEnough && !await isReleaseDeprecated(terminal, name, version)) {
      return version
    }
  }
  return undefined
}
