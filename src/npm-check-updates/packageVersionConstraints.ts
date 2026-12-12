import { compileAllowedVersions, compilePackageNamePatterns, type PatternMatcher } from '../options/packageRulePatterns.js'
import type { PackageRuleConfig } from '../options/PackageRules.js'
import type { DependencyType } from '../package-json/DependencyType.js'
import type { PackageMetadata } from '../package-json/PackageMetadata.js'
import { findDependencyDeclaration, getMinimumVersion } from './dependencyDeclarations.js'

export interface ConstrainedPackage {
  name: string
  currentVersion: string
  allowsVersion: PatternMatcher
}

export interface PackageVersionRule {
  matchesName: PatternMatcher
  allowsVersion: PatternMatcher
}

export const compilePackageVersionRules = (rules: readonly PackageRuleConfig[]): PackageVersionRule[] => {
  return rules.map(({ matchPackageNames, allowedVersions }) => ({
    matchesName: compilePackageNamePatterns(matchPackageNames),
    allowsVersion: compileAllowedVersions(allowedVersions)
  }))
}

export const findPackageVersionRule = (rules: readonly PackageVersionRule[], name: string): PackageVersionRule | undefined => {
  return rules.findLast(rule => rule.matchesName(name))
}

export const collectConstrainedPackages = (
  pkg: PackageMetadata,
  dependencyTypes: readonly DependencyType[],
  rules: readonly PackageVersionRule[],
  ignorePackages: readonly string[] | undefined
): ConstrainedPackage[] => {
  const packageNames = new Set(dependencyTypes.flatMap(type => Object.keys(pkg[type] ?? {})))
  const constrainedPackages: ConstrainedPackage[] = []
  for (const name of packageNames) {
    const rule = findPackageVersionRule(rules, name)
    if (rule === undefined || ignorePackages?.includes(name) === true) {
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
