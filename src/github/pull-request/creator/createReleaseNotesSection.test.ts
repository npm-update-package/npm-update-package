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
      const actual = createReleaseNotesSection('example', releases, '2.0.0', 'all')

      assert.strictEqual(actual, `## Release notes

<details>
<summary>example</summary>

### [v1.0.0](https://redirect.github.com/npm-update-package/example/releases/tag/v1.0.0)

### [v2.0.0](https://redirect.github.com/npm-update-package/example/releases/tag/v2.0.0)

</details>`)
    })
  })
})

await it('prioritizes the target and major boundaries, including 0.x minor releases', () => {
  const url = 'https://github.com/example/project/blob/HEAD/CHANGELOG.md'
  const versions = ['0.2.0', '2.0.0', '2.1.0', '2.1.1', '3.0.0', '3.1.2']
  const releases = versions.map(version => ({ tag: `v${version}`, url, changes: `Change ${version}` }))
  const expected = {
    all: versions,
    minor: ['0.2.0', '2.0.0', '2.1.0', '3.0.0', '3.1.2'],
    major: ['0.2.0', '2.0.0', '3.0.0', '3.1.2'],
    target: ['3.1.2'],
    links: []
  }
  for (const level of ['all', 'minor', 'major', 'target', 'links'] as const) {
    const result = createReleaseNotesSection('example', releases, '3.1.2', level)
    assert.deepEqual(versions.filter(version => result.includes(`Change ${version}`)), expected[level])
    for (const version of versions) assert.ok(result.includes(`[v${version} (CHANGELOG.md)](https://redirect.github.com/example/project/blob/HEAD/CHANGELOG.md)`))
  }
})

await it('consolidates release links by source on redirect.github.com', () => {
  const result = createReleaseNotesSection('example', [
    { tag: 'v1.1.0', url: 'https://github.com/example/project/blob/HEAD/CHANGELOG.md', changes: 'Change' },
    { tag: 'v1.2.0', url: 'https://github.com/example/project/releases/tag/v1.2.0' },
    { tag: 'v1.3.0', url: 'https://github.com/example/project/releases/tag/v1.3.0' }
  ], '1.3.0', 'summary')
  assert.equal(result, '## Release notes\n\n[CHANGELOG.md](https://redirect.github.com/example/project/blob/HEAD/CHANGELOG.md) · [GitHub Releases](https://redirect.github.com/example/project/releases)')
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
  ], '2.0.0', 'all')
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

await it('keeps an unrecognized tag as a link when filtering excerpts', () => {
  const url = 'https://github.com/example/project/blob/HEAD/CHANGELOG.md'
  const result = createReleaseNotesSection('example', [
    { tag: 'next', url, changes: 'Unversioned change' }
  ], '2.0.0', 'major')
  assert.ok(result.includes('[next (CHANGELOG.md)](https://redirect.github.com/example/project/blob/HEAD/CHANGELOG.md)'))
  assert.ok(!result.includes('Unversioned change'))
})
