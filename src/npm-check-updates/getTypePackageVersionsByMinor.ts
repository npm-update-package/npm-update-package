import { gt, parse, rsort, SemVer } from 'semver'
import { findLockedVersion } from '../package-manager/npm/findLockedVersion.js'
import { getNpmVersions } from '../package-manager/npm/getNpmVersions.js'
import type { NpmLockfileContents } from '../package-manager/npm/NpmLockfile.js'
import { canApplyVersion } from './canApplyVersion.js'
import type { CheckWithVersionConstraintsOptions } from './CheckWithVersionConstraintsOptions.js'
import { findDependencyDeclaration } from './findDependencyDeclaration.js'
import { findPackageVersionRule } from './findPackageVersionRule.js'
import { getMinimumVersion } from './getMinimumVersion.js'

/**
 * Collects stable upgrades for one dependency, grouped by major and minor.
 * @param name - The declared package name.
 * @param parameters - The manifest, selected dependency sections, and version rules.
 * @param lockfile - Current npm resolutions, if available.
 * @returns Upgrade candidates from newest to oldest, including the unchanged minor as a fallback.
 */
export const getTypePackageVersionsByMinor = async (
  name: string,
  parameters: Pick<CheckWithVersionConstraintsOptions, 'pkg' | 'dependencyTypes' | 'rules'>,
  lockfile: NpmLockfileContents | undefined
): Promise<{ byMinor: Map<string, string[]>; current: SemVer } | undefined> => {
  const { pkg, dependencyTypes, rules } = parameters
  const minimum = getMinimumVersion(findDependencyDeclaration(pkg, name, dependencyTypes)?.version)
  if (minimum === undefined) {
    return undefined
  }
  const lockedVersion = findLockedVersion(lockfile, name)
  const locked = getMinimumVersion(lockedVersion)
  const current = locked !== undefined && gt(locked, minimum) ? locked : minimum
  const rule = findPackageVersionRule(rules, name)
  const publishedVersions = await getNpmVersions(name)
  const versions = publishedVersions.filter(version => {
    const parsed = parse(version)
    return parsed !== null && parsed.prerelease.length === 0 &&
      gt(parsed, minimum) && (rule?.allowsVersion(version) ?? true) &&
      canApplyVersion(pkg, name, version, dependencyTypes, lockedVersion)
  })
  const byMinor = new Map<string, string[]>()
  for (const version of rsort(versions)) {
    const parsed = new SemVer(version)
    const minor = `${parsed.major}.${parsed.minor}`
    const list = byMinor.get(minor) ?? []
    list.push(version)
    byMinor.set(minor, list)
  }
  const currentMinor = `${current.major}.${current.minor}`
  if (!byMinor.has(currentMinor)) {
    byMinor.set(currentMinor, [])
  }
  return { byMinor, current }
}
