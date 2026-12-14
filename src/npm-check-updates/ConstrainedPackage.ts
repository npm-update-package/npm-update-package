import type { PatternMatcher } from '../options/PatternMatcher.js'

/**
 * A declared dependency and the version predicate to use when resolving its next release.
 */
export interface ConstrainedPackage {
  name: string
  /** The minimum version declared in the manifest. */
  currentVersion: string
  allowsVersion: PatternMatcher
}
