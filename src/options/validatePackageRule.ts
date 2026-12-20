import { PackageRule, type PackageRuleConfig } from './PackageRules.js'

/**
 * Copies explicitly configured boolean actions after checking their types.
 * @param rule - The original rule.
 * @param config - The validated rule to populate.
 * @param position - The rule location used in error messages.
 */
function applyBooleanActions (rule: object, config: PackageRuleConfig, position: string): void {
  for (const key of ['enabled', 'alignTypes'] as const) {
    if (!Object.hasOwn(rule, key)) continue
    const value: unknown = Reflect.get(rule, key)
    if (!PackageRule.types[1].props[key].is(value)) {
      throw new Error(`Invalid ${position}.${key}. Expected a boolean.`)
    }
    config[key] = value
  }
}

/**
 * Validates one package rule and identifies invalid fields by rule position.
 * @param rule - The raw rule from the configuration or CLI argument.
 * @param index - The zero-based position of the rule in its array.
 * @returns The validated name patterns and update settings.
 * @throws The rule has an invalid shape, an unknown field, or an invalid pattern.
 */
export const validatePackageRule = (rule: unknown, index: number): PackageRuleConfig => {
  const position = `packageRules[${index}]`
  if (rule === null || typeof rule !== 'object' || Array.isArray(rule)) {
    throw new Error(`${position} must be an object.`)
  }

  const [matchFields, actionFields] = PackageRule.types
  const unknownKeys = Object.keys(rule).filter(key => !Object.hasOwn(matchFields.props, key) && !Object.hasOwn(actionFields.props, key))
  if (unknownKeys.length > 0) {
    throw new Error(`Unknown options in ${position}: ${unknownKeys.join(', ')}.`)
  }

  if (!('matchPackageNames' in rule) || !matchFields.props.matchPackageNames.is(rule.matchPackageNames)) {
    throw new Error(`${position}.matchPackageNames must contain valid package name patterns. Use "*" or "**" by itself.`)
  }
  const config: PackageRuleConfig = { matchPackageNames: rule.matchPackageNames }
  applyBooleanActions(rule, config, position)
  if ('allowedVersions' in rule) {
    if (!actionFields.props.allowedVersions.is(rule.allowedVersions)) {
      throw new Error(`Invalid ${position}.allowedVersions for ${rule.matchPackageNames.join(', ')}. Expected a SemVer range, a regular expression or null.`)
    }
    config.allowedVersions = rule.allowedVersions
  }
  if ('groupName' in rule) {
    if (!actionFields.props.groupName.is(rule.groupName)) {
      throw new Error(`Invalid ${position}.groupName. Expected a non-empty string or null.`)
    }
    config.groupName = typeof rule.groupName === 'string' ? rule.groupName.trim() : rule.groupName
  }
  if (Object.keys(actionFields.props).every(key => !Object.hasOwn(config, key))) {
    throw new Error(`${position} must specify enabled, alignTypes, allowedVersions or groupName.`)
  }
  return config
}
