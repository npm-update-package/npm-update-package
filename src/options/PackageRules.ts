import { array, refinement, string, type } from 'io-ts'
import { validRange } from 'semver'

const isVersionRange = (range: string): boolean => range.trim() !== '' && validRange(range) !== null
const isPackageName = (name: string): boolean => /^(?:@[\w.-]+\/)?[\w.-]+$/.test(name)

const PackageNames = array(refinement(string, isPackageName))
const PackageRule = type({
  matchPackageNames: refinement(PackageNames, names => names.length > 0),
  allowedVersions: refinement(string, isVersionRange)
})
export const PackageRules = array(PackageRule)

export const validatePackageRules = (value: unknown): void => {
  if (!Array.isArray(value)) {
    throw new TypeError('packageRules must be an array.')
  }

  for (const [index, rule] of value.entries()) {
    const position = `packageRules[${index}]`
    if (rule === null || typeof rule !== 'object' || Array.isArray(rule)) {
      throw new Error(`${position} must be an object.`)
    }

    const unknownKeys = Object.keys(rule).filter(key => !Object.hasOwn(PackageRule.props, key))
    if (unknownKeys.length > 0) {
      throw new Error(`Unknown options in ${position}: ${unknownKeys.join(', ')}.`)
    }

    if (!PackageRule.props.matchPackageNames.is(rule.matchPackageNames)) {
      throw new Error(`${position}.matchPackageNames must contain at least one package name.`)
    }
    if (!PackageRule.props.allowedVersions.is(rule.allowedVersions)) {
      throw new Error(`Invalid ${position}.allowedVersions for ${rule.matchPackageNames.join(', ')}. Expected a SemVer range.`)
    }
  }
}
