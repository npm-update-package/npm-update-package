import type { DependencyType } from '../package-json/DependencyType.js'
import type { PackageMetadata } from '../package-json/PackageMetadata.js'
import { compileIgnoredPackagePattern } from './compileIgnoredPackagePattern.js'
import type { ConstrainedPackage } from './ConstrainedPackage.js'
import { findDependencyDeclaration } from './findDependencyDeclaration.js'
import { findPackageVersionRule } from './findPackageVersionRule.js'
import { getMinimumVersion } from './getMinimumVersion.js'
import type { PackageVersionRule } from './PackageVersionRule.js'

/**
 * Finds declared dependencies that have an applicable version rule and a SemVer minimum.
 * @param pkg - The project manifest before the update.
 * @param dependencyTypes - The dependency sections to inspect, in lookup order.
 * @param rules - The compiled rules in configuration order.
 * @param ignorePackages - Dependency names or patterns to skip before registry lookup.
 * @returns The constrained dependencies to look up in the registry, with duplicate names combined.
 */
export const collectConstrainedPackages = (
  pkg: PackageMetadata,
  dependencyTypes: readonly DependencyType[],
  rules: readonly PackageVersionRule[],
  ignorePackages: readonly string[] | undefined
): ConstrainedPackage[] => {
  const packageNames = new Set(dependencyTypes.flatMap(type => Object.keys(pkg[type] ?? {})))
  const ignored = (ignorePackages ?? []).map(pattern => compileIgnoredPackagePattern(pattern))
  const constrainedPackages: ConstrainedPackage[] = []
  for (const name of packageNames) {
    const rule = findPackageVersionRule(rules, name)
    if (rule === undefined || ignored.some(matches => matches(name))) {
      continue
    }

    const dependency = findDependencyDeclaration(pkg, name, dependencyTypes)
    const currentVersion = getMinimumVersion(dependency?.version)
    if (currentVersion !== undefined) {
      constrainedPackages.push({ name, currentVersion: currentVersion.version, allowsVersion: rule.allowsVersion })
    }
  }
  return constrainedPackages
}
