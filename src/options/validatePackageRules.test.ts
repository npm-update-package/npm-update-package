import assert from 'node:assert/strict'
import { it } from 'node:test'
import { validatePackageRules } from './validatePackageRules.js'

it('validates package rules and preserves their order', () => {
  const rules = [
    { matchPackageNames: ['**'], alignTypes: true },
    { matchPackageNames: ['@types/**', '!@types/node'], groupName: 'Types' },
    { matchPackageNames: ['express'], alignTypes: false },
    // eslint-disable-next-line unicorn/no-null -- Explicit null clears an earlier group.
    { matchPackageNames: ['typescript'], groupName: null },
    { matchPackageNames: ['*'], allowedVersions: '<6' },
    // eslint-disable-next-line unicorn/no-null -- Explicit null clears an earlier constraint.
    { matchPackageNames: ['foo'], allowedVersions: null },
    { matchPackageNames: ['jest', '@jest/types'], groupName: 'Jest' },
    { matchPackageNames: ['@types/*', '!@types/node'], allowedVersions: '/^1[.]/' }
  ]

  assert.deepEqual(validatePackageRules(rules), rules)
  assert.deepEqual(validatePackageRules([]), [])
})

it('identifies malformed rules by position', () => {
  assert.throws(() => validatePackageRules(undefined), /packageRules must be an array/)
  assert.throws(() => validatePackageRules([[]]), /packageRules\[0\] must be an object/)
  assert.throws(() => validatePackageRules([42]), /packageRules\[0\] must be an object/)
  assert.throws(() => validatePackageRules([{ future: true }]), /Unknown options in packageRules\[0\].*future/)
  assert.throws(() => validatePackageRules([{}]), /packageRules\[0\].matchPackageNames must contain/)
})

it('rejects invalid name and version patterns', () => {
  for (const names of [[], [' '], ['*', '!typescript'], ['**', '!typescript'], ['foo', '**'], ['/[/']]) {
    assert.throws(() => validatePackageRules([{ matchPackageNames: names, allowedVersions: '1.2.3' }]), /matchPackageNames must contain/)
  }

  assert.throws(() => validatePackageRules([{ matchPackageNames: ['typescript'] }]), /must specify enabled, alignTypes, allowedVersions or groupName/)
  for (const allowedVersions of [' ', 'latest']) {
    assert.throws(() => validatePackageRules([{ matchPackageNames: ['@types/node'], allowedVersions }]), /allowedVersions for @types\/node/)
  }
})

it('accepts enabled as the only action and rejects non-boolean values', () => {
  const rule = { matchPackageNames: ['@types/*'], enabled: false }
  assert.deepEqual(validatePackageRules([rule]), [rule])
  assert.throws(() => validatePackageRules([{ ...rule, enabled: 'false' }]), /Invalid packageRules\[0\]\.enabled/)
})

it('rejects non-boolean alignment settings', () => {
  for (const alignTypes of ['false', 0, undefined]) {
    assert.throws(() => validatePackageRules([{ matchPackageNames: ['express'], alignTypes }]), /Invalid packageRules\[0\].alignTypes/)
  }
})

it('rejects invalid group names', () => {
  for (const groupName of ['', ' ', 42]) {
    assert.throws(() => validatePackageRules([{ matchPackageNames: ['jest'], groupName }]), /Invalid packageRules\[0\].groupName/)
  }
})
