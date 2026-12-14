import assert from 'node:assert/strict'
import { it } from 'node:test'
import { compileIgnoredPackagePattern } from './compileIgnoredPackagePattern.js'

it('matches npm-check-updates ignore globs, scoped names and regexp entries', () => {
  const matches = compileIgnoredPackagePattern('private-*, @scope/* @other_*')
  assert.equal(matches('private-example'), true)
  assert.equal(matches('@scope/example'), true)
  assert.equal(matches('@other/example'), true)
  assert.equal(matches('public-example'), false)

  const regex = compileIgnoredPackagePattern('/^private-[0-9]+$/')
  assert.equal(regex('private-12'), true)
  assert.equal(regex('private-example'), false)
  assert.equal(compileIgnoredPackagePattern('')('any-package'), true)
})

it('uses npm-check-updates glob semantics for ignore entries', () => {
  const matches = compileIgnoredPackagePattern('@types/pkg{10..12},@scope/Name')

  assert.equal(matches('@types/pkg11'), false)
  assert.equal(matches('@scope/Name'), true)
  assert.equal(matches('@scope/name'), false)
})
