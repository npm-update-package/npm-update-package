import { compilePackageNamePattern } from './compilePackageNamePattern.js'
import type { PatternMatcher } from './PatternMatcher.js'

export const compilePackageNamePatterns = (patterns: readonly string[]): PatternMatcher => {
  const positive: PatternMatcher[] = []
  const negative: PatternMatcher[] = []
  for (const pattern of patterns) {
    const matchers = pattern.startsWith('!') ? negative : positive
    matchers.push(compilePackageNamePattern(pattern))
  }
  return name =>
    (positive.length === 0 || positive.some(matches => matches(name))) &&
    negative.every(matches => matches(name))
}
