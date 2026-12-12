import type { Options } from '../options/Options.js'
import type { DependencyType } from '../package-json/DependencyType.js'
import type { PackageMetadata } from '../package-json/PackageMetadata.js'
import { findDependencyDeclaration, getMinimumVersion } from './dependencyDeclarations.js'

export interface ConstrainedPackage {
  name: string
  currentVersion: string
  ranges: string[]
}

export const getAllowedVersionRanges = (packageRules: NonNullable<Options['packageRules']>): ReadonlyMap<string, string[]> => {
  const allowedVersions = new Map<string, string[]>()
  for (const rule of packageRules) {
    for (const name of rule.matchPackageNames) {
      const ranges = allowedVersions.get(name) ?? []
      ranges.push(rule.allowedVersions)
      allowedVersions.set(name, ranges)
    }
  }
  return allowedVersions
}

export const collectConstrainedPackages = (
  pkg: PackageMetadata,
  dependencyTypes: readonly DependencyType[],
  allowedVersions: ReadonlyMap<string, string[]>,
  ignorePackages: readonly string[] | undefined
): ConstrainedPackage[] => {
  const constrainedPackages: ConstrainedPackage[] = []
  for (const [name, ranges] of allowedVersions) {
    if (ignorePackages?.includes(name) === true) {
      continue
    }
    const dependency = findDependencyDeclaration(pkg, name, dependencyTypes)
    const currentVersion = getMinimumVersion(dependency?.version)
    if (currentVersion !== undefined) {
      constrainedPackages.push({ name, currentVersion: currentVersion.version, ranges })
    }
  }
  return constrainedPackages
}
