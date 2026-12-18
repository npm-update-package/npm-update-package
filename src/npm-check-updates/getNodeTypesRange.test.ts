import assert from 'node:assert/strict'
import { it } from 'node:test'
import { getNodeTypesRange } from './getNodeTypesRange.js'

await it('matches the specified major and minor without pinning the patch', () => {
  assert.equal(getNodeTypesRange('22'), '^22.0.0')
  assert.equal(getNodeTypesRange('22.0'), '~22.0.0')
  assert.equal(getNodeTypesRange('v22.23.5'), '~22.23.0')
})

await it('rejects aliases, ranges and invalid Node.js versions', () => {
  for (const value of ['lts/*', '^22', '22.03', '22.3.x', '', undefined, 22]) {
    assert.equal(getNodeTypesRange(value), undefined)
  }
})
