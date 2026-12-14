import { gt, type minVersion } from 'semver'
import type { DependencyType } from '../package-json/DependencyType.js'
import type { PackageMetadata } from '../package-json/PackageMetadata.js'
import { getMinimumVersion } from './getMinimumVersion.js'

/**
 * Finds the declaration used by npm-check-updates for a dependency that may appear in multiple sections.
 * @remarks Lookup favors the lowest range minimum and uses the last selected section on ties. A declaration without a SemVer minimum resets the comparison for subsequent sections.
 * @param pkg - The project manifest before the update.
 * @param packageName - The dependency name from the manifest.
 * @param dependencyTypes - The dependency sections to inspect, in lookup order.
 * @returns The selected declaration and its section, or `undefined` if the name is absent.
 */
export const findDependencyDeclaration = (
  pkg: PackageMetadata,
  packageName: string,
  dependencyTypes: readonly DependencyType[]
): { version: string; type: DependencyType } | undefined => {
  let dependency: { version: string; type: DependencyType } | undefined
  let lowestVersion: NonNullable<ReturnType<typeof minVersion>> | undefined
  for (const type of dependencyTypes) {
    const version = pkg[type]?.[packageName]

    if (version === undefined) {
      continue
    }

    const minimum = getMinimumVersion(version)
    if (minimum !== undefined && lowestVersion !== undefined && gt(minimum, lowestVersion)) {
      continue
    }

    dependency = { version, type }
    lowestVersion = minimum
  }

  return dependency
}
