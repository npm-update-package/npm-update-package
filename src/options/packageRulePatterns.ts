import stubTrue from 'lodash/stubTrue.js'
import { Minimatch } from 'minimatch'
import { RE2JS } from 're2js'
import { Range } from 'semver'

export type PatternMatcher = (value: string) => boolean

const compileRegex = (pattern: string): PatternMatcher | undefined => {
  if (!/^!?\//.test(pattern) || !/\/i?$/.test(pattern)) {
    return undefined
  }

  const expression = pattern.replace(/^!?\//, '').replace(/\/i?$/, '')
  const flags = pattern.endsWith('/i') ? RE2JS.CASE_INSENSITIVE : 0
  const regex = RE2JS.compile(expression, flags)
  const isNegated = pattern.startsWith('!')
  return value => regex.test(value) !== isNegated
}

const compilePackageNamePattern = (pattern: string): PatternMatcher => {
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

export const compileAllowedVersions = (pattern: string): PatternMatcher => {
  const regex = compileRegex(pattern)
  if (regex !== undefined) {
    return regex
  }

  const range = new Range(pattern)
  return version => range.test(version)
}
