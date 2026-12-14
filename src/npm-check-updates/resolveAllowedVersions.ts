import { gt, prerelease, valid } from 'semver'
import { getReleaseAgeCutoff } from '../package-manager/npm/getReleaseAgeCutoff.js'
import { Npm } from '../package-manager/npm/Npm.js'
import type { Terminal } from '../terminal/Terminal.js'
import type { ConstrainedPackage } from './ConstrainedPackage.js'
import { findEligibleRelease } from './findEligibleRelease.js'

/**
 * Resolves constrained dependencies to their newest eligible stable releases.
 * @remarks A candidate must be newer than the declaration minimum, satisfy the rule, meet the configured npm release age, and have no deprecation notice.
 * @param terminal - The command runner for the target project.
 * @param constrainedPackages - The dependency declarations and their version predicates.
 * @returns The exact target versions by name. Dependencies with no eligible upgrade are omitted.
 */
export const resolveAllowedVersions = async (
  terminal: Terminal,
  constrainedPackages: readonly ConstrainedPackage[]
): Promise<Record<string, string>> => {
  const npm = new Npm(terminal)
  const cutoff = await getReleaseAgeCutoff(terminal)
  const selectedVersions: Record<string, string> = Object.create(null) as Record<string, string>

  for (const { name, currentVersion, allowsVersion } of constrainedPackages) {
    const versions = await npm.getVersions(name)
    const eligibleVersions = versions.filter(version =>
      valid(version) !== null &&
      prerelease(version) === null &&
      allowsVersion(version) &&
      gt(version, currentVersion)
    )
    if (eligibleVersions.length === 0) {
      continue
    }

    const version = await findEligibleRelease(terminal, name, eligibleVersions, cutoff)
    if (version !== undefined) {
      selectedVersions[name] = version
    }
  }

  return selectedVersions
}
