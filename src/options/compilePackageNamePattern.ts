import stubTrue from 'lodash/stubTrue.js'
import { Minimatch } from 'minimatch'
import { compileRegex } from './compileRegex.js'
import type { PatternMatcher } from './PatternMatcher.js'

/**
 * Compiles a single package-name pattern.
 * @remarks Globs are case-insensitive. A regular expression is case-sensitive unless it uses the `i` flag.
 * Minimatch preserves Renovate glob syntax, including numeric brace ranges.
 * @param pattern - A name, glob, delimited regular expression, or the standalone wildcard.
 * @returns A predicate for matching names, with negation applied when present.
 */
export const compilePackageNamePattern = (pattern: string): PatternMatcher => {
  if (pattern === '*') {
    return stubTrue
  }

  const regex = compileRegex(pattern)
  if (regex !== undefined) {
    return regex
  }

  const glob = new Minimatch(pattern, { dot: true, nocase: true })
  return name => glob.match(name)
}
