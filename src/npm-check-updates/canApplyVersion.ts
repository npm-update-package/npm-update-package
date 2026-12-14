import { gt } from 'semver'
import type { DependencyType } from '../package-json/DependencyType.js'
import type { PackageMetadata } from '../package-json/PackageMetadata.js'
import { getMinimumVersion } from './getMinimumVersion.js'

/**
 * Checks whether a candidate would lower the minimum version in any selected declaration.
 * @param pkg - The project manifest before the update.
 * @param name - The dependency name from the manifest.
 * @param version - The exact version to check.
 * @param dependencyTypes - The dependency sections to inspect, in lookup order.
 * @returns Whether the candidate can be applied without a downgrade.
 */
export const canApplyVersion = (
  pkg: PackageMetadata,
  name: string,
  version: string,
  dependencyTypes: readonly DependencyType[]
): boolean => {
  return dependencyTypes.every(type => {
    const minimum = getMinimumVersion(pkg[type]?.[name])
    return minimum === undefined || !gt(minimum, version)
  })
}
