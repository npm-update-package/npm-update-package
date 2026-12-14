import assert from 'node:assert/strict'
import { it } from 'node:test'
import { compileAllowedVersions } from './compileAllowedVersions.js'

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

it('rejects backreferences that RE2 does not support', () => {
  assert.throws(() => compileAllowedVersions(String.raw`/^(1)\.\1\./`))
})
