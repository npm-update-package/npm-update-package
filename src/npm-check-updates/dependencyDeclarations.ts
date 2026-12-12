import { gt, minVersion, validRange } from 'semver'
import { DependencyType } from '../package-json/DependencyType.js'
import type { PackageMetadata } from '../package-json/PackageMetadata.js'

const defaultLookupTypes = [
  DependencyType.Dependencies,
  DependencyType.DevDependencies,
  DependencyType.OptionalDependencies
]

export const getMinimumVersion = (range: string | undefined): NonNullable<ReturnType<typeof minVersion>> | undefined => {
  return range === undefined || validRange(range) === null ? undefined : (minVersion(range) ?? undefined)
}

export const getSelectedDependencyTypes = (dependencyTypes: readonly DependencyType[]): readonly DependencyType[] => {
  return dependencyTypes.length === 0 ? defaultLookupTypes : dependencyTypes
}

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
