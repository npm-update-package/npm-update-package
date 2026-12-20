import assert from 'node:assert/strict'
import { it } from 'node:test'
import { DependencyType } from '../package-json/DependencyType.js'
import { findTypePackagePairs } from './findTypePackagePairs.js'

const pkg = {
  name: 'project',
  version: '1.0.0',
  dependencies: { foo: '1.0.0', bar: '1.0.0' },
  devDependencies: { '@types/foo': '1.0.0', '@types/bar': '1.0.0' }
}
const sections = [DependencyType.Dependencies, DependencyType.DevDependencies]

it('applies the last explicit setting across both names and inherits the default for other pairs', () => {
  const rules = [
    { matchPackageNames: ['@types/foo'], alignTypes: true },
    { matchPackageNames: ['foo'], alignTypes: false }
  ]
  assert.deepEqual(findTypePackagePairs(pkg, sections, undefined, rules, true), [
    { runtime: 'bar', types: '@types/bar', groupName: 'bar' }
  ])
})

it('keeps opt-in alignment within selected, non-ignored dependencies', () => {
  const rules = [{ matchPackageNames: ['foo'], alignTypes: true }]
  assert.deepEqual(findTypePackagePairs(pkg, sections, undefined, rules, false), [
    { runtime: 'foo', types: '@types/foo', groupName: 'foo' }
  ])
  assert.deepEqual(findTypePackagePairs(pkg, sections, ['@types/*'], rules, false), [])
  assert.deepEqual(findTypePackagePairs(pkg, [DependencyType.Dependencies], undefined, rules, false), [])
})

it('does not pair @types/node with the node npm package', () => {
  const project = { ...pkg, dependencies: { node: '22.0.0' }, devDependencies: { '@types/node': '22.0.0' } }
  assert.deepEqual(findTypePackagePairs(project, sections, undefined, [], true), [])
})

it('keeps automatic type pairing after clearing explicit groups', () => {
  const rules = [
    { matchPackageNames: ['*'], groupName: 'Shared' },
    // eslint-disable-next-line unicorn/no-null -- Explicit null clears an earlier group.
    { matchPackageNames: ['foo', '@types/foo'], groupName: null }
  ]
  assert.deepEqual(findTypePackagePairs(pkg, sections, undefined, rules, true), [
    { runtime: 'foo', types: '@types/foo', groupName: 'foo' },
    { runtime: 'bar', types: '@types/bar', groupName: 'Shared' }
  ])
})
