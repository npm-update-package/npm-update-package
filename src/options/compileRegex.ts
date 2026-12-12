import { RE2JS } from 're2js'
import type { PatternMatcher } from './PatternMatcher.js'

export const compileRegex = (pattern: string): PatternMatcher | undefined => {
  if (!/^!?\//.test(pattern) || !/\/i?$/.test(pattern)) {
    return undefined
  }

  const expression = pattern.replace(/^!?\//, '').replace(/\/i?$/, '')
  const flags = pattern.endsWith('/i') ? RE2JS.CASE_INSENSITIVE : 0
  const regex = RE2JS.compile(expression, flags)
  const isNegated = pattern.startsWith('!')
  return value => regex.test(value) !== isNegated
}
