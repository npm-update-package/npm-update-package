import assert from 'node:assert/strict'
import { it } from 'node:test'
import { validatePackageRules } from './validatePackageRules.js'

it('validates package rules and preserves their order', () => {
  const rules = [
    { matchPackageNames: ['*'], allowedVersions: '<6' },
    { matchPackageNames: ['@types/*', '!@types/node'], allowedVersions: '/^1[.]/' }
  ]

  assert.deepEqual(validatePackageRules(rules), rules)
  assert.deepEqual(validatePackageRules([]), [])
})

it('identifies malformed rules by position', () => {
  assert.throws(() => validatePackageRules(undefined), /packageRules must be an array/)
  assert.throws(() => validatePackageRules([[]]), /packageRules\[0\] must be an object/)
  assert.throws(() => validatePackageRules([42]), /packageRules\[0\] must be an object/)
  assert.throws(() => validatePackageRules([{ groupName: 'future' }]), /Unknown options in packageRules\[0\].*groupName/)
  assert.throws(() => validatePackageRules([{}]), /packageRules\[0\].matchPackageNames must contain/)
})

it('rejects invalid name and version patterns', () => {
  for (const names of [[], [' '], ['*', '!typescript'], ['/[/']]) {
    assert.throws(() => validatePackageRules([{ matchPackageNames: names, allowedVersions: '1.2.3' }]), /matchPackageNames must contain/)
  }

  assert.throws(() => validatePackageRules([{ matchPackageNames: ['typescript'] }]), /Invalid.*allowedVersions/)
  for (const allowedVersions of [' ', 'latest']) {
    assert.throws(() => validatePackageRules([{ matchPackageNames: ['@types/node'], allowedVersions }]), /allowedVersions for @types\/node/)
  }
})
