import stubFalse from 'lodash/stubFalse.js'
import assert from 'node:assert/strict'
import { it } from 'node:test'
import { logger } from '../logger/logger.js'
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
  assert.deepEqual(findTypePackagePairs(pkg, sections, stubFalse, rules, true), [
    { runtime: 'bar', types: '@types/bar', groupName: 'bar' }
  ])
})

it('keeps opt-in alignment within selected, non-ignored dependencies', () => {
  const rules = [{ matchPackageNames: ['foo'], alignTypes: true }]
  assert.deepEqual(findTypePackagePairs(pkg, sections, stubFalse, rules, false), [
    { runtime: 'foo', types: '@types/foo', groupName: 'foo' }
  ])
  assert.deepEqual(findTypePackagePairs(pkg, sections, name => name.startsWith('@types/'), rules, false), [])
  assert.deepEqual(findTypePackagePairs(pkg, [DependencyType.Dependencies], stubFalse, rules, false), [])
})

it('does not pair @types/node with the node npm package', () => {
  const project = { ...pkg, dependencies: { node: '22.0.0' }, devDependencies: { '@types/node': '22.0.0' } }
  assert.deepEqual(findTypePackagePairs(project, sections, stubFalse, [], true), [])
})

it('keeps automatic type pairing after clearing explicit groups', () => {
  const rules = [
    { matchPackageNames: ['*'], groupName: 'Shared' },
    // eslint-disable-next-line unicorn/no-null -- Explicit null clears an earlier group.
    { matchPackageNames: ['foo', '@types/foo'], groupName: null }
  ]
  assert.deepEqual(findTypePackagePairs(pkg, sections, stubFalse, rules, true), [
    { runtime: 'foo', types: '@types/foo', groupName: 'foo' },
    { runtime: 'bar', types: '@types/bar', groupName: 'Shared' }
  ])
})

it('logs only the pair whose groups differ after a rule clears one group', context => {
  const info = context.mock.method(logger, 'info')
  const rules = [
    { matchPackageNames: ['*'], groupName: 'Shared' },
    // eslint-disable-next-line unicorn/no-null -- Explicit null clears an earlier group.
    { matchPackageNames: ['foo'], groupName: null }
  ]
  assert.deepEqual(findTypePackagePairs(pkg, sections, stubFalse, rules, true), [
    { runtime: 'bar', types: '@types/bar', groupName: 'Shared' }
  ])
  assert.deepEqual(info.mock.calls.map(call => call.arguments), [
    ['Checking foo and @types/foo independently because their groupName settings differ.']
  ])
})
