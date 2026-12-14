import type { PatternMatcher } from '../options/PatternMatcher.js'

/**
 * A package rule whose name and version patterns have been compiled.
 */
export interface PackageVersionRule {
  matchesName: PatternMatcher
  allowsVersion: PatternMatcher
}
