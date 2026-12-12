import { array, refinement, string, type, type TypeOf } from 'io-ts'
import { compileAllowedVersions, compilePackageNamePatterns } from './packageRulePatterns.js'

const canCompile = (compile: () => unknown): boolean => {
  try {
    compile()
    return true
  } catch {
    return false
  }
}

const isPackageNamePatterns = (patterns: string[]): boolean =>
  patterns.length > 0 &&
  patterns.every(pattern => pattern.trim() !== '') &&
  (patterns.length === 1 || !patterns.includes('*')) &&
  canCompile(() => compilePackageNamePatterns(patterns))

const isAllowedVersions = (pattern: string): boolean =>
  pattern.trim() !== '' && canCompile(() => compileAllowedVersions(pattern))

const PackageNamePatterns = refinement(array(string), isPackageNamePatterns)
const PackageRule = type({
  matchPackageNames: PackageNamePatterns,
  allowedVersions: refinement(string, isAllowedVersions)
})
export const PackageRules = array(PackageRule)
export type PackageRuleConfig = TypeOf<typeof PackageRule>

export const validatePackageRules = (value: unknown): PackageRuleConfig[] => {
  if (!Array.isArray(value)) {
    throw new TypeError('packageRules must be an array.')
  }

  return value.map((rule: unknown, index) => {
    const position = `packageRules[${index}]`
    if (rule === null || typeof rule !== 'object' || Array.isArray(rule)) {
      throw new Error(`${position} must be an object.`)
    }

    const unknownKeys = Object.keys(rule).filter(key => !Object.hasOwn(PackageRule.props, key))
    if (unknownKeys.length > 0) {
      throw new Error(`Unknown options in ${position}: ${unknownKeys.join(', ')}.`)
    }

    if (!('matchPackageNames' in rule) || !PackageNamePatterns.is(rule.matchPackageNames)) {
      throw new Error(`${position}.matchPackageNames must contain valid package name patterns. Use "*" by itself.`)
    }
    if (!('allowedVersions' in rule) || !PackageRule.props.allowedVersions.is(rule.allowedVersions)) {
      throw new Error(`Invalid ${position}.allowedVersions for ${rule.matchPackageNames.join(', ')}. Expected a SemVer range or a regular expression.`)
    }
    return { matchPackageNames: rule.matchPackageNames, allowedVersions: rule.allowedVersions }
  })
}
