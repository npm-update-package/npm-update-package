import type { RunOptions } from 'npm-check-updates'
import type { PatternMatcher } from '../options/PatternMatcher.js'
import type { DependencyType } from '../package-json/DependencyType.js'
import type { PackageMetadata } from '../package-json/PackageMetadata.js'
import type { PackageVersionRule } from './PackageVersionRule.js'

/**
 * Inputs for checking both ordinary and version-constrained dependencies.
 */
export interface CheckWithVersionConstraintsOptions {
  /** The project manifest used to find current dependency declarations. */
  pkg: PackageMetadata

  /** The dependency sections to inspect, in lookup order. */
  dependencyTypes: readonly DependencyType[]

  /** Checks whether to skip a dependency before looking up constrained versions. */
  isExcluded: PatternMatcher

  /** The options passed to npm-check-updates. */
  options: RunOptions

  /** The compiled package rules in configuration order. */
  rules: readonly PackageVersionRule[]
}
