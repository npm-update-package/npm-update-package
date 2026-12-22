import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { isNotFoundError } from './isNotFoundError.js'

await describe('isNotFoundError', async () => {
  await it('recognizes a numeric 404 regardless of the error class', () => {
    assert.ok(isNotFoundError({ status: 404 }))
    const error = Object.assign(new Error('Not found'), { status: 404 })
    assert.ok(isNotFoundError(error))
  })

  await it('rejects other statuses and values without a numeric status', () => {
    // eslint-disable-next-line unicorn/no-null -- A caught value can be null.
    assert.equal(isNotFoundError(null), false)
    for (const value of [{ status: 403 }, { status: 500 }, { status: '404' }, new Error('Not found'), undefined, 404]) {
      assert.equal(isNotFoundError(value), false)
    }
  })
})
