import assert from 'node:assert'
import {
  describe,
  it
} from 'node:test'
import type { Branch } from '../../GitHub.js'
import { findBranchByName } from './findBranchByName.js'

await describe('findBranchByName', async () => {
  const branch = {
    name: 'main'
  } as unknown as Branch
  const branches: Branch[] = [branch]

  await it('returns branch if exists', () => {
    const actual = findBranchByName(branches, 'main')

    assert.strictEqual(actual, branch)
  })

  await it('returns undefined if branch does not exist', () => {
    const actual = findBranchByName(branches, 'develop')

    assert.strictEqual(actual, undefined)
  })
})
