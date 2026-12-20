import type { ActiveVersionRule, PackageVersionRule } from './PackageVersionRule.js'

/**
 * Finds the last package rule that matches a dependency name.
 * @param rules - The compiled rules in configuration order.
 * @param name - The dependency name from the manifest.
 * @returns The winning rule, or `undefined` if no rule matches.
 */
export const findPackageVersionRule = (rules: readonly PackageVersionRule[], name: string): ActiveVersionRule | undefined => {
  const last = rules.findLast(rule => rule.matchesName(name))
  return last?.allowsVersion === undefined ? undefined : last
}
