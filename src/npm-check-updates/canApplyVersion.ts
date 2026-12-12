import { gt } from 'semver'
import type { DependencyType } from '../package-json/DependencyType.js'
import type { PackageMetadata } from '../package-json/PackageMetadata.js'
import { getMinimumVersion } from './getMinimumVersion.js'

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
