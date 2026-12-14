import { minVersion, validRange } from 'semver'

/**
 * Finds the lowest version allowed by a manifest declaration.
 * @param range - The dependency declaration from the manifest.
 * @returns The minimum SemVer, or `undefined` for an absent, invalid, or unsatisfiable range.
 */
export const getMinimumVersion = (range: string | undefined): NonNullable<ReturnType<typeof minVersion>> | undefined => {
  return range === undefined || validRange(range) === null ? undefined : (minVersion(range) ?? undefined)
}
