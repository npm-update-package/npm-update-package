import { Range } from 'semver'
import { compileRegex } from './compileRegex.js'
import type { PatternMatcher } from './PatternMatcher.js'

/**
 * Compiles a SemVer constraint or delimited regular expression into a version matcher.
 * @param pattern - The configured allowed-versions pattern.
 * @returns A predicate that accepts versions allowed by the pattern.
 * @throws The range or regular expression is invalid.
 */
export const compileAllowedVersions = (pattern: string): PatternMatcher => {
  const regex = compileRegex(pattern)
  if (regex !== undefined) {
    return regex
  }

  const range = new Range(pattern)
  return version => range.test(version)
}
