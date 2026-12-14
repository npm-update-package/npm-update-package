import { rsort } from 'semver'
import { isReleaseDeprecated } from '../package-manager/npm/isReleaseDeprecated.js'
import { readReleaseTimes } from '../package-manager/npm/readReleaseTimes.js'

/**
 * Selects the highest candidate that meets the release age requirement and is not deprecated.
 * @param name - The dependency name from the manifest.
 * @param versions - Candidate versions to sort in descending order in place.
 * @param cutoff - The latest eligible publication time in milliseconds since the Unix epoch. Pass `undefined` to skip the age check.
 * @returns The selected version, or `undefined` when no candidate qualifies.
 */
export const findEligibleRelease = async (
  name: string,
  versions: string[],
  cutoff: number | undefined
): Promise<string | undefined> => {
  const releaseTimes = cutoff === undefined ? {} : await readReleaseTimes(name)
  for (const version of rsort(versions)) {
    const isOldEnough = cutoff === undefined || Date.parse(releaseTimes[version] ?? '') <= cutoff
    if (isOldEnough && !await isReleaseDeprecated(name, version)) {
      return version
    }
  }
  return undefined
}
