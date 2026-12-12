import stubTrue from 'lodash/stubTrue.js'
import { Minimatch } from 'minimatch'
import { compileRegex } from './compileRegex.js'
import type { PatternMatcher } from './PatternMatcher.js'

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
