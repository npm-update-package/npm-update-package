import { compilePackageNamePatterns } from './compilePackageNamePatterns.js'
import type { PackageRuleConfig } from './PackageRules.js'

/**
 * Compiles the rules that set a group name, in configuration order.
 * @param rules - The package rules from the file and CLI.
 * @returns The group names and their matching predicates.
 */
export const compilePackageGroupRules = (rules: readonly PackageRuleConfig[]) =>
  rules.flatMap(({ matchPackageNames, groupName }) => groupName === undefined
    ? []
    : {
        groupName: groupName ?? undefined,
        matchesName: compilePackageNamePatterns(matchPackageNames)
      })
