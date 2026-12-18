import assert from 'node:assert/strict'
import {
  describe,
  it
} from 'node:test'
import { DependencyType } from '../package-json/DependencyType.js'
import { createDepOptionValue } from './createDepOptionValue.js'

await describe('createDepOptionValue', async () => {
  await it('joins dependency types in the supplied order', () => {
    const actual = createDepOptionValue([
      DependencyType.PeerDependencies,
      DependencyType.Dependencies,
      DependencyType.OptionalDependencies
    ])

    assert.equal(actual, 'peer,prod,optional')
  })

  await it('returns a single value without a separator', () => {
    assert.equal(createDepOptionValue([DependencyType.DevDependencies]), 'dev')
  })

  await it('uses the default lookup sections for an empty list', () => {
    assert.equal(createDepOptionValue([]), 'prod,dev,optional')
  })
})
