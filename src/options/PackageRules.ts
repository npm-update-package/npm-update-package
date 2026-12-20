import { array, boolean, intersection, nullType, partial, refinement, string, type, type TypeOf, union } from 'io-ts'
import { isAllowedVersions } from './isAllowedVersions.js'
import { isPackageNamePatterns } from './isPackageNamePatterns.js'

const GroupName = refinement(string, value => value.trim().length > 0)
const PackageNamePatterns = refinement(array(string), isPackageNamePatterns)
/**
 * Runtime schema for one rule that restricts dependency updates.
 */
export const PackageRule = intersection([
  type({ matchPackageNames: PackageNamePatterns }),
  partial({
    alignTypes: boolean,
    allowedVersions: refinement(string, isAllowedVersions),
    groupName: union([nullType, GroupName])
  })
])
/**
 * Runtime schema for package rules in evaluation order.
 */
export const PackageRules = array(PackageRule)
/**
 * The configuration fields for a single package rule.
 */
export type PackageRuleConfig = TypeOf<typeof PackageRule>
