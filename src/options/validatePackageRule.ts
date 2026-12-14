import { PackageRule, type PackageRuleConfig } from './PackageRules.js'

/**
 * Validates one package rule and identifies invalid fields by rule position.
 * @param rule - The raw rule from the configuration or CLI argument.
 * @param index - The zero-based position of the rule in its array.
 * @returns The validated name patterns and version constraint.
 * @throws The rule has an invalid shape, an unknown field, or an invalid pattern.
 */
export const validatePackageRule = (rule: unknown, index: number): PackageRuleConfig => {
  const position = `packageRules[${index}]`
  if (rule === null || typeof rule !== 'object' || Array.isArray(rule)) {
    throw new Error(`${position} must be an object.`)
  }

  const unknownKeys = Object.keys(rule).filter(key => !Object.hasOwn(PackageRule.props, key))
  if (unknownKeys.length > 0) {
    throw new Error(`Unknown options in ${position}: ${unknownKeys.join(', ')}.`)
  }

  if (!('matchPackageNames' in rule) || !PackageRule.props.matchPackageNames.is(rule.matchPackageNames)) {
    throw new Error(`${position}.matchPackageNames must contain valid package name patterns. Use "*" by itself.`)
  }
  if (!('allowedVersions' in rule) || !PackageRule.props.allowedVersions.is(rule.allowedVersions)) {
    throw new Error(`Invalid ${position}.allowedVersions for ${rule.matchPackageNames.join(', ')}. Expected a SemVer range or a regular expression.`)
  }
  return { matchPackageNames: rule.matchPackageNames, allowedVersions: rule.allowedVersions }
}
