import type { PatternMatcher } from '../options/PatternMatcher.js'

/**
 * A package rule whose name and version patterns have been compiled.
 */
export interface ActiveVersionRule {
  matchesName: PatternMatcher
  allowsVersion: PatternMatcher
}

/** A matching rule can explicitly clear a constraint set by a previous rule. */
export type PackageVersionRule = ActiveVersionRule | { matchesName: PatternMatcher, allowsVersion: undefined }
