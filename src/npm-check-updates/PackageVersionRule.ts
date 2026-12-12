import type { PatternMatcher } from '../options/PatternMatcher.js'

export interface PackageVersionRule {
  matchesName: PatternMatcher
  allowsVersion: PatternMatcher
}
