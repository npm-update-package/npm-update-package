import assert from 'node:assert/strict'
import { it } from 'node:test'
import { compilePackageNamePatterns } from './compilePackageNamePatterns.js'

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

it('matches Renovate-style numeric brace ranges in scoped package names', () => {
  const matches = compilePackageNamePatterns(['@types/pkg{10..12}'])

  assert.equal(matches('@types/pkg10'), true)
  assert.equal(matches('@types/PKG11'), true)
  assert.equal(matches('@types/pkg12'), true)
  assert.equal(matches('@types/pkg13'), false)
})
