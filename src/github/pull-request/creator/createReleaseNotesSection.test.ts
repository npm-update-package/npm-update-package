import assert from 'node:assert'
import {
  describe,
  it
} from 'node:test'
import type { Release } from '../../releases/Release.js'
import { createReleaseNotesSection } from './createReleaseNotesSection.js'

await describe('createReleaseNotesSection', async () => {
  await describe('create', async () => {
    await it('returns release notes section', () => {
      const releases: Release[] = [
        {
          tag: 'v1.0.0',
          url: 'https://github.com/npm-update-package/example/releases/tag/v1.0.0'
        },
        {
          tag: 'v2.0.0',
          url: 'https://github.com/npm-update-package/example/releases/tag/v2.0.0'
        }
      ]
      const actual = createReleaseNotesSection(releases, 'github.test', 1000)

      assert.strictEqual(actual, `## Release notes

- [v1.0.0](https://github.test/npm-update-package/example/releases/tag/v1.0.0)
- [v2.0.0](https://github.test/npm-update-package/example/releases/tag/v2.0.0)`)
    })
  })
})

await it('bounds excerpts but keeps source links for remaining versions', () => {
  const url = 'https://github.com/example/project/blob/HEAD/CHANGELOG.md'
  const result = createReleaseNotesSection([
    { tag: 'v1.1.0', url, changes: 'First change' },
    { tag: 'v1.2.0', url, changes: 'Second change' }
  ], 'github.com', 6)
  assert.ok(result.includes('First…'))
  assert.ok(result.includes(`[v1.2.0 (CHANGELOG.md)](${url})`))
  assert.ok(!result.includes('Second'))
})
