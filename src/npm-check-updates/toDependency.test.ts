import assert from 'node:assert/strict'
import {
  describe,
  it
} from 'node:test'
import { DependencyType } from '../package-json/DependencyType.js'
import { toDependency } from './toDependency.js'

await describe('toDependency', async () => {
  const mappings = [
    [DependencyType.Dependencies, 'prod'],
    [DependencyType.DevDependencies, 'dev'],
    [DependencyType.PeerDependencies, 'peer'],
    [DependencyType.BundledDependencies, 'bundledDependencies'],
    [DependencyType.OptionalDependencies, 'optional']
  ] as const

  for (const [type, expected] of mappings) {
    await it(`maps ${type} to ${expected}`, () => {
      assert.equal(toDependency(type), expected)
    })
  }
})
