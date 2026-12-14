import { coerce } from 'semver'
import type { SemVer } from './SemVer.js'

/**
 * Coerces a version or dependency declaration to a normalized SemVer.
 * @param version - The string to coerce.
 * @returns The version string and its numeric components.
 * @throws If the string cannot be coerced to a version.
 */
export const parseSemVer = (version: string): SemVer => {
  const semver = coerce(version)

  if (semver === null) {
    throw new Error(`Failed to parse version. version=${version}`)
  }

  return {
    version: semver.version,
    major: semver.major,
    minor: semver.minor,
    patch: semver.patch
  }
}
