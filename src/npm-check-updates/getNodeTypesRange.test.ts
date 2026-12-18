import assert from 'node:assert/strict'
import { it } from 'node:test'
import { getNodeTypesRange } from './getNodeTypesRange.js'

await it('matches the specified major and minor without pinning the patch', () => {
  assert.equal(getNodeTypesRange('22'), '^22.0.0')
  assert.equal(getNodeTypesRange('22.0'), '~22.0.0')
  assert.equal(getNodeTypesRange('v22.23.5'), '~22.23.0')
})

await it('uses the lowest supported Node.js release for engine ranges', () => {
  for (const value of ['22', '22.x', '>=22']) {
    assert.equal(getNodeTypesRange(value), '^22.0.0')
  }
  assert.equal(getNodeTypesRange('>=22.0.0'), '~22.0.0')
  assert.equal(getNodeTypesRange('^24 || ^22.12.3'), '~22.12.0')
  assert.equal(getNodeTypesRange('>=20.11 <23'), '~20.11.0')
})

await it('rejects missing lower bounds, unsatisfiable ranges and invalid settings', () => {
  for (const value of ['*', '<24', '>=22 <22', 'lts/*', '22.03', '', undefined, 22]) {
    assert.equal(getNodeTypesRange(value), undefined)
  }
})
