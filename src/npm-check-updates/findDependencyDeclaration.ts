import { gt, type minVersion } from 'semver'
import type { DependencyType } from '../package-json/DependencyType.js'
import type { PackageMetadata } from '../package-json/PackageMetadata.js'
import { getMinimumVersion } from './getMinimumVersion.js'

export const findDependencyDeclaration = (
  pkg: PackageMetadata,
  packageName: string,
  dependencyTypes: readonly DependencyType[]
): { version: string; type: DependencyType } | undefined => {
  let dependency: { version: string; type: DependencyType } | undefined
  let lowestVersion: NonNullable<ReturnType<typeof minVersion>> | undefined
  // npm-check-updates uses the lowest range minimum and the last selected section on ties.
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
