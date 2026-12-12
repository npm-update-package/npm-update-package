import { gt, prerelease, valid } from 'semver'
import { getReleaseAgeCutoff } from '../package-manager/npm/getReleaseAgeCutoff.js'
import { Npm } from '../package-manager/npm/Npm.js'
import type { Terminal } from '../terminal/Terminal.js'
import type { ConstrainedPackage } from './ConstrainedPackage.js'
import { findEligibleRelease } from './findEligibleRelease.js'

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
