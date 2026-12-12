import type { PackageVersionRule } from './PackageVersionRule.js'

export const findPackageVersionRule = (rules: readonly PackageVersionRule[], name: string): PackageVersionRule | undefined => {
  return rules.findLast(rule => rule.matchesName(name))
}
