import { compileBooleanPackageRules } from './compileBooleanPackageRules.js'
import type { Options } from './Options.js'
import type { PatternMatcher } from './PatternMatcher.js'

/**
 * Resolves exclusions before looking up versions or pairing type definitions.
 * @param options - Exact dependency names and ordered package rules.
 * @returns A predicate that gives exact exclusions priority over enabled rules.
 */
export const compilePackageExclusions = (options: Pick<Options, 'ignoreDeps' | 'packageRules'>): PatternMatcher => {
  const ignored = new Set(options.ignoreDeps)
  const enabled = compileBooleanPackageRules(options.packageRules ?? [], rule => rule.enabled, true)
  return name => ignored.has(name) || !enabled(name)
}
