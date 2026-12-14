import { gt } from 'semver'
import type { DependencyType } from '../package-json/DependencyType.js'
import type { PackageMetadata } from '../package-json/PackageMetadata.js'
import { getMinimumVersion } from './getMinimumVersion.js'

/**
 * Checks whether a candidate would lower a selected declaration or the current lockfile resolution.
 * @param pkg - The project manifest before the update.
 * @param name - The dependency name from the manifest.
 * @param version - The exact version to check.
 * @param dependencyTypes - The dependency sections to inspect, in lookup order.
 * @param lockedVersion - The current top-level resolution in the lockfile, if any.
 * @returns Whether the candidate can be applied without a downgrade.
 */
export const canApplyVersion = (
  pkg: PackageMetadata,
  name: string,
  version: string,
  dependencyTypes: readonly DependencyType[],
  lockedVersion: string | undefined
): boolean => {
  const locked = getMinimumVersion(lockedVersion)
  if (locked !== undefined && gt(locked, version)) {
    return false
  }

  return dependencyTypes.every(type => {
    const minimum = getMinimumVersion(pkg[type]?.[name])
    return minimum === undefined || !gt(minimum, version)
  })
}
