import assert from 'node:assert'
import {
  describe,
  it
} from 'node:test'
import { parseSemVer } from './parseSemVer.js'

await describe('parseSemVer', async () => {
  await it('returns parsed data if version is valid', () => {
    const actual = parseSemVer('^1.2.3')

    assert.strictEqual(actual.version, '1.2.3')
    assert.strictEqual(actual.major, 1)
    assert.strictEqual(actual.minor, 2)
    assert.strictEqual(actual.patch, 3)
  })

  await it('throws error if version is invalid', () => {
    assert.throws(() => parseSemVer(''), Error)
  })
})
