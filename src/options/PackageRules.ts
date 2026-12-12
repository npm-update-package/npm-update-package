import { array, refinement, string, type, type TypeOf } from 'io-ts'
import { isAllowedVersions } from './isAllowedVersions.js'
import { isPackageNamePatterns } from './isPackageNamePatterns.js'

const PackageNamePatterns = refinement(array(string), isPackageNamePatterns)
export const PackageRule = type({
  matchPackageNames: PackageNamePatterns,
  allowedVersions: refinement(string, isAllowedVersions)
})
export const PackageRules = array(PackageRule)
export type PackageRuleConfig = TypeOf<typeof PackageRule>
