import { compilePackageNamePatterns } from './compilePackageNamePatterns.js'
import type { PackageRuleConfig } from './PackageRules.js'

/**
 * Resolves a boolean setting across one or more package names in configuration order.
 * @param rules - Package rules from the file and CLI.
 * @param select - Reads the setting, leaving unrelated rules out of the lookup.
 * @param isEnabledByDefault - The top-level setting.
 * @returns A lookup that uses the last explicit value matching any supplied name.
 */
export const compileBooleanPackageRules = (
  rules: readonly PackageRuleConfig[],
  select: (rule: PackageRuleConfig) => boolean | undefined,
  isEnabledByDefault: boolean
) => {
  const compiled = rules.flatMap(rule => {
    const value = select(rule)
    return value === undefined ? [] : { value, matches: compilePackageNamePatterns(rule.matchPackageNames) }
  })
  return (...names: string[]) => compiled.findLast(({ matches }) => names.some(name => matches(name)))?.value ?? isEnabledByDefault
}
