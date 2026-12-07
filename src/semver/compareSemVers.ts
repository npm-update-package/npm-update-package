import type { SemVer } from './SemVer.js'
import { SemVerLevel } from './SemVerLevel.js'

/**
 * Classifies a version change by its first changed component.
 * @param version1 - The original version.
 * @param version2 - The new version.
 * @returns The change level, or undefined for equal versions. A prerelease-only change counts as a patch.
 */
export const compareSemVers = (version1: SemVer, version2: SemVer): SemVerLevel | undefined => {
  if (version1.major !== version2.major) {
    return SemVerLevel.Major
  }

  if (version1.minor !== version2.minor) {
    return SemVerLevel.Minor
  }

  if (version1.version !== version2.version) {
    return SemVerLevel.Patch
  }

  return undefined
}
