import { PackageRule, type PackageRuleConfig } from './PackageRules.js'

/**
 * Checks a boolean package setting without coercing strings or numbers.
 * @param value - The raw setting.
 * @param field - The indexed configuration path.
 * @returns The validated boolean.
 * @throws The setting is not a boolean.
 */
const validateBoolean = (value: unknown, field: string) => {
  if (typeof value !== 'boolean') {
    throw new TypeError(`Invalid ${field}. Expected a boolean.`)
  }
  return value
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
    throw new Error(`${position}.matchPackageNames must contain valid package name patterns. Use "*" by itself.`)
  }
  const config: PackageRuleConfig = { matchPackageNames: rule.matchPackageNames }
  if ('alignTypes' in rule) {
    config.alignTypes = validateBoolean(rule.alignTypes, `${position}.alignTypes`)
  }
  if ('allowedVersions' in rule) {
    if (!actionFields.props.allowedVersions.is(rule.allowedVersions)) {
      throw new Error(`Invalid ${position}.allowedVersions for ${rule.matchPackageNames.join(', ')}. Expected a SemVer range or a regular expression.`)
    }
    config.allowedVersions = rule.allowedVersions
  }
  if ('fetchReleaseNotes' in rule) {
    config.fetchReleaseNotes = validateBoolean(rule.fetchReleaseNotes, `${position}.fetchReleaseNotes`)
  }
  if ('groupName' in rule) {
    if (!actionFields.props.groupName.is(rule.groupName)) {
      throw new Error(`Invalid ${position}.groupName. Expected a non-empty string.`)
    }
    config.groupName = rule.groupName
  }
  if (Object.keys(actionFields.props).every(key => !Object.hasOwn(config, key))) {
    throw new Error(`${position} must specify alignTypes, allowedVersions, fetchReleaseNotes or groupName.`)
  }
  return config
}
