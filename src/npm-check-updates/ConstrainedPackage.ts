import type { PatternMatcher } from '../options/PatternMatcher.js'

export interface ConstrainedPackage {
  name: string
  currentVersion: string
  allowsVersion: PatternMatcher
}
