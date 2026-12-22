import assert from 'node:assert'
import {
  describe,
  it
} from 'node:test'
import { JSDOM } from 'jsdom'
import { createMarkdown } from 'safe-marked'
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
      const actual = createReleaseNotesSection('example', releases, 'github.test', 1000)

      assert.strictEqual(actual, `## Release notes

<details>
<summary>example</summary>

### [v1.0.0](https://github.test/npm-update-package/example/releases/tag/v1.0.0)

### [v2.0.0](https://github.test/npm-update-package/example/releases/tag/v2.0.0)

</details>`)
    })
  })
})

await it('bounds excerpts but keeps source links for remaining versions', () => {
  const url = 'https://github.com/example/project/blob/HEAD/CHANGELOG.md'
  const result = createReleaseNotesSection('example', [
    { tag: 'v1.1.0', url, changes: 'First change' },
    { tag: 'v1.2.0', url, changes: 'Second change' }
  ], 'github.com', 6)
  assert.ok(result.includes('First…'))
  assert.ok(result.includes(`[v1.2.0 (CHANGELOG.md)](${url})`))
  assert.ok(!result.includes('Second'))
})

await it('renders Markdown and confines untrusted or truncated content to its release', () => {
  const url = 'https://github.com/example/project/blob/HEAD/CHANGELOG.md'
  const changes = [
    '### Added', '', '- **Support** for `parse()`', '',
    '</details> @someone', '', '```js', 'x'.repeat(2000)
  ].join('\n')
  const result = createReleaseNotesSection('example', [
    { tag: 'v1.0.0', url, changes },
    { tag: 'v2.0.0', url, changes: 'Next change' }
  ], 'github.com', 3000)
  assert.ok(!result.includes('@someone'))
  const parseMarkdown = createMarkdown()
  const { document } = new JSDOM(parseMarkdown(result)).window
  assert.equal(document.querySelector('details summary')?.textContent, 'example')
  assert.equal(document.querySelector('blockquote h3')?.textContent, 'Added')
  assert.equal(document.querySelector('li strong')?.textContent, 'Support')
  assert.equal(document.querySelector('li code')?.textContent, 'parse()')
  assert.ok(document.querySelector('pre code')?.textContent?.includes('…'))
  assert.equal(document.querySelector('details > blockquote:last-child p')?.textContent, 'Next change')
})
