import assert from 'node:assert/strict'
import { it } from 'node:test'
import { isBranchNameOccupied } from './isBranchNameOccupied.js'

it('recognizes both directions of a Git branch path conflict', () => {
  const readable = 'npm-update-package/groups/jest'
  const nested = `${readable}/older-hash`
  const occupied = new Set([nested])
  assert.equal(isBranchNameOccupied(occupied, readable), true)
  assert.equal(isBranchNameOccupied(occupied, nested), true)
  assert.equal(isBranchNameOccupied(occupied, `${nested}/another-ref`), true)
  assert.equal(isBranchNameOccupied(occupied, `${readable}--new-hash`), false)
})
