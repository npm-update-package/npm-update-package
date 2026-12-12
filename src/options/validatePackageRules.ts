import type { PackageRuleConfig } from './PackageRules.js'
import { validatePackageRule } from './validatePackageRule.js'

export const validatePackageRules = (value: unknown): PackageRuleConfig[] => {
  if (!Array.isArray(value)) {
    throw new TypeError('packageRules must be an array.')
  }

  return value.map((rule, index) => validatePackageRule(rule, index))
}
