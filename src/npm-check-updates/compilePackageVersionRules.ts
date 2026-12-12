import { compileAllowedVersions } from '../options/compileAllowedVersions.js'
import { compilePackageNamePatterns } from '../options/compilePackageNamePatterns.js'
import type { PackageRuleConfig } from '../options/PackageRules.js'
import type { PackageVersionRule } from './PackageVersionRule.js'

export const compilePackageVersionRules = (rules: readonly PackageRuleConfig[]): PackageVersionRule[] => {
  return rules.map(({ matchPackageNames, allowedVersions }) => ({
    matchesName: compilePackageNamePatterns(matchPackageNames),
    allowsVersion: compileAllowedVersions(allowedVersions)
  }))
}
