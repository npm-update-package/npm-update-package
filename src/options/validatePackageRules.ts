import type { PackageRuleConfig } from './PackageRules.js'
import { validatePackageRule } from './validatePackageRule.js'

/**
 * Validates the package rule array used by the configuration file and the CLI.
 * @param value - The raw rule array.
 * @returns The validated rules in their original order.
 * @throws The value is not an array or a rule is invalid.
 */
export const validatePackageRules = (value: unknown): PackageRuleConfig[] => {
  if (!Array.isArray(value)) {
    throw new TypeError('packageRules must be an array.')
  }

  return value.map((rule, index) => validatePackageRule(rule, index))
}
