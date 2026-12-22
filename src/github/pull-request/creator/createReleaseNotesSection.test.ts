import assert from 'node:assert/strict'
import { it } from 'node:test'
import { createReleaseNotesSection } from './createReleaseNotesSection.js'

await it('lists GitHub releases in order using the redirect host', () => {
  const releases = ['v1.0.0', 'v2.0.0'].map(tag => ({
    tag,
    url: `https://github.com/example/project/releases/tag/${tag}`
  }))
  assert.equal(createReleaseNotesSection(releases), `## Release notes

- [v1.0.0](https://redirect.github.com/example/project/releases/tag/v1.0.0)
- [v2.0.0](https://redirect.github.com/example/project/releases/tag/v2.0.0)`)
})
