import { gt, prerelease, valid } from 'semver'
import { getNpmVersions } from '../package-manager/npm/getNpmVersions.js'
import type { Terminal } from '../terminal/Terminal.js'
import type { ConstrainedPackage } from './ConstrainedPackage.js'
import { findEligibleRelease } from './findEligibleRelease.js'

/**
 * Looks up the newest eligible release for one constrained dependency.
 * @param terminal - The command runner for the target project.
 * @param dependency - The declared version and compiled version constraint.
 * @param cutoff - The latest eligible publication timestamp, if configured.
 * @returns The selected version or `undefined` if none qualifies.
 */
export const resolveAllowedVersion = async (terminal: Terminal, dependency: ConstrainedPackage, cutoff: number | undefined): Promise<string | undefined> => {
  const { name, currentVersion, allowsVersion } = dependency
  const versions = await getNpmVersions(terminal, name)
  const eligibleVersions = versions.filter(version =>
    valid(version) !== null &&
    prerelease(version) === null &&
    allowsVersion(version) &&
    gt(version, currentVersion)
  )
  return eligibleVersions.length > 0
    ? await findEligibleRelease(terminal, name, eligibleVersions, cutoff)
    : undefined
}
