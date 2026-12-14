import { RE2JS } from 're2js'
import type { PatternMatcher } from './PatternMatcher.js'

/**
 * Compiles a slash-delimited RE2 expression with optional negation and case-insensitive matching.
 * @remarks Uses RE2 syntax for compatibility with Renovate patterns.
 * @param pattern - The configured pattern, such as `/pattern/i` or `!/pattern/`.
 * @returns A predicate for the expression, or `undefined` for an undelimited pattern.
 * @throws The delimited expression is invalid or uses unsupported RE2 syntax.
 */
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
