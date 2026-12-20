import assert from 'node:assert/strict'
import { it } from 'node:test'
import { compilePackageVersionRules } from './compilePackageVersionRules.js'
import { findPackageVersionRule } from './findPackageVersionRule.js'

it('uses the version predicate from the last matching rule', () => {
  const rules = compilePackageVersionRules([
    { matchPackageNames: ['@types/*'], allowedVersions: '<24' },
    { matchPackageNames: ['@types/node'], allowedVersions: '^22' }
  ])

  const node = findPackageVersionRule(rules, '@types/node')
  assert.ok(node)
  assert.equal(node.allowsVersion('22.1.0'), true)
  assert.equal(node.allowsVersion('23.0.0'), false)
  assert.equal(findPackageVersionRule(rules, '@types/jest')?.allowsVersion('23.0.0'), true)
  assert.equal(findPackageVersionRule(rules, 'typescript'), undefined)
})

it('restores ordinary selection only for packages whose constraint is cleared', () => {
  const rules = compilePackageVersionRules([
    { matchPackageNames: ['*'], allowedVersions: '^1' },
    // eslint-disable-next-line unicorn/no-null -- Explicit null clears a constraint.
    { matchPackageNames: ['foo', 'bar'], allowedVersions: null },
    { matchPackageNames: ['foo'], groupName: 'Tools' },
    { matchPackageNames: ['bar'], allowedVersions: '^2' }
  ])
  assert.equal(findPackageVersionRule(rules, 'foo'), undefined)
  assert.equal(findPackageVersionRule(rules, 'bar')?.allowsVersion('2.1.0'), true)
  assert.equal(findPackageVersionRule(rules, 'baz')?.allowsVersion('2.1.0'), false)
})
