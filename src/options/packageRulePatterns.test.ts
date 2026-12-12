import assert from 'node:assert/strict'
import { it } from 'node:test'
import { compileAllowedVersions, compilePackageNamePatterns } from './packageRulePatterns.js'

it('matches exact names and case-insensitive globs with exclusions', () => {
  const matches = compilePackageNamePatterns(['@Types/*', 'TYPESCRIPT', '!@types/node', '!/^@types/excluded$/'])
  assert.equal(matches('@types/jest'), true)
  assert.equal(matches('typescript'), true)
  assert.equal(matches('@types/node'), false)
  assert.equal(matches('@types/excluded'), false)
  assert.equal(matches('unrelated'), false)
})

it('supports exclusion-only matchers and a standalone wildcard for scoped names', () => {
  const matches = compilePackageNamePatterns(['!/^@TYPES//i'])
  assert.equal(matches('@types/node'), false)
  assert.equal(matches('@scope/package'), true)
  assert.equal(compilePackageNamePatterns(['*'])('@scope/package'), true)
})

it('matches version ranges, regular expressions, and negated regular expressions', () => {
  const range = compileAllowedVersions('<2.0.0')
  assert.equal(range('1.9.0'), true)
  assert.equal(range('2.0.0'), false)
  const positive = compileAllowedVersions('/^1[.]2[.]/')
  assert.equal(positive('1.2.3'), true)
  assert.equal(positive('1.3.3'), false)
  const negative = compileAllowedVersions('!/^1[.]2[.]/')
  assert.equal(negative('1.2.3'), false)
  assert.equal(negative('1.3.3'), true)
})
