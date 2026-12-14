import { gt, prerelease, valid } from 'semver'
import { getNpmVersions } from '../package-manager/npm/getNpmVersions.js'
import type { ConstrainedPackage } from './ConstrainedPackage.js'
import { findEligibleRelease } from './findEligibleRelease.js'

/**
 * Looks up the newest eligible release for one constrained dependency.
 * @param dependency - The declared version and compiled version constraint.
 * @param cutoff - The latest eligible publication timestamp, if configured.
 * @returns The selected version or `undefined` if none qualifies.
 */
export const resolveAllowedVersion = async (dependency: ConstrainedPackage, cutoff: number | undefined): Promise<string | undefined> => {
  const { name, currentVersion, allowsVersion } = dependency
  const versions = await getNpmVersions(name)
  const eligibleVersions = versions.filter(version =>
    valid(version) !== null &&
    prerelease(version) === null &&
    allowsVersion(version) &&
    gt(version, currentVersion)
  )
  return eligibleVersions.length > 0
    ? await findEligibleRelease(name, eligibleVersions, cutoff)
    : undefined
}
