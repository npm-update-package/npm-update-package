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
      const actual = createReleaseNotesSection(releases, 'github.test')

      assert.strictEqual(actual, `## Release notes

- [v1.0.0](https://github.test/npm-update-package/example/releases/tag/v1.0.0)
- [v2.0.0](https://github.test/npm-update-package/example/releases/tag/v2.0.0)`)
    })
  })
})
