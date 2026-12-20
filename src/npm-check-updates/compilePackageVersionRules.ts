import { compileAllowedVersions } from '../options/compileAllowedVersions.js'
import { compilePackageNamePatterns } from '../options/compilePackageNamePatterns.js'
import type { PackageRuleConfig } from '../options/PackageRules.js'
import type { PackageVersionRule } from './PackageVersionRule.js'

/**
 * Compiles package name and version patterns into predicates.
 * @param rules - The package rules in configuration order.
 * @returns The compiled rules in the same order.
 */
export const compilePackageVersionRules = (rules: readonly PackageRuleConfig[]): PackageVersionRule[] => {
  return rules.flatMap(({ matchPackageNames, allowedVersions }) => allowedVersions === undefined
    ? []
    : {
        matchesName: compilePackageNamePatterns(matchPackageNames),
        allowsVersion: allowedVersions === null ? undefined : compileAllowedVersions(allowedVersions)
      })
}
