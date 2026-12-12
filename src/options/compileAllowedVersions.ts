import { Range } from 'semver'
import { compileRegex } from './compileRegex.js'
import type { PatternMatcher } from './PatternMatcher.js'

export const compileAllowedVersions = (pattern: string): PatternMatcher => {
  const regex = compileRegex(pattern)
  if (regex !== undefined) {
    return regex
  }

  const range = new Range(pattern)
  return version => range.test(version)
}
