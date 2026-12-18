import assert from 'node:assert/strict'
import { it } from 'node:test'
import { validatePackageRules } from './validatePackageRules.js'

it('validates package rules and preserves their order', () => {
  const rules = [
    { matchPackageNames: ['*'], allowedVersions: '<6' },
    { matchPackageNames: ['jest', '@jest/types'], groupName: 'Jest' },
    { matchPackageNames: ['@types/*', '!@types/node'], allowedVersions: '/^1[.]/' },
    { matchPackageNames: ['@types/example'], alignTypes: false }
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
  for (const names of [[], [' '], ['*', '!typescript'], ['/[/']]) {
    assert.throws(() => validatePackageRules([{ matchPackageNames: names, allowedVersions: '1.2.3' }]), /matchPackageNames must contain/)
  }

  assert.throws(() => validatePackageRules([{ matchPackageNames: ['typescript'] }]), /must specify allowedVersions, groupName, or alignTypes/)
  for (const allowedVersions of [' ', 'latest']) {
    assert.throws(() => validatePackageRules([{ matchPackageNames: ['@types/node'], allowedVersions }]), /allowedVersions for @types\/node/)
  }
})

it('rejects invalid group names', () => {
  for (const groupName of ['', ' ', 42]) {
    assert.throws(() => validatePackageRules([{ matchPackageNames: ['jest'], groupName }]), /Invalid packageRules\[0\].groupName/)
  }
})

it('rejects a non-boolean type alignment override', () => {
  assert.throws(() => validatePackageRules([{ matchPackageNames: ['@types/example'], alignTypes: 'false' }]),
    /packageRules\[0\].alignTypes must be a boolean/)
})
