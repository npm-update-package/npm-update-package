import stubTrue from 'lodash/stubTrue.js'
import picomatch from 'picomatch'
import type { PatternMatcher } from '../options/PatternMatcher.js'

/**
 * Compiles an ignore entry using the name matching accepted by npm-check-updates.
 * @remarks Uses Picomatch like npm-check-updates so the registry prefilter and the ordinary update check agree.
 * @param pattern - An exact name, glob, regular expression, or delimited list.
 * @returns A predicate that reports whether the dependency should be ignored.
 */
export const compileIgnoredPackagePattern = (pattern: string): PatternMatcher => {
  if (pattern === '') {
    return stubTrue
  }
  if (pattern.startsWith('/') && pattern.endsWith('/')) {
    const regex = new RegExp(pattern.slice(1, -1))
    return name => regex.test(name)
  }

  const globs = pattern.split(/[\s,]+/).map(glob => ({
    matches: picomatch(glob),
    canMatchScope: !glob.includes('/')
  }))
  return name => globs.some(({ matches, canMatchScope }) =>
    matches(name) || (canMatchScope && name.includes('/') && matches(name.replaceAll('/', '_')))
  )
}
