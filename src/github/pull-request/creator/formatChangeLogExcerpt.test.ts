import assert from 'node:assert/strict'
import { it } from 'node:test'
import { JSDOM } from 'jsdom'
import { createMarkdown } from 'safe-marked'
import { formatChangeLogExcerpt } from './formatChangeLogExcerpt.js'

const source = 'https://github.com/example/project/blob/HEAD/CHANGELOG.md'
const repository = 'https://redirect.github.com/example/project'

await it('links GitHub references in the upstream repository and preserves explicit owners', () => {
  const result = formatChangeLogExcerpt([
    'Fixes #42 and GH-23, see other/repo#45 and commit abcdef1234567.',
    '[PR](https://github.com/other/repo/pull/56) by @alice'
  ].join('\n'), source)
  assert.ok(result.includes(`Fixes [#42](${repository}/issues/42)`))
  assert.ok(result.includes(`[GH-23](${repository}/issues/23)`))
  assert.ok(result.includes('[other/repo#45](https://redirect.github.com/other/repo/issues/45)'))
  assert.ok(result.includes(`${repository}/commit/abcdef1234567`))
  assert.ok(result.includes('[PR](https://redirect.github.com/other/repo/pull/56)'))
  assert.ok(!result.includes('@alice'))
})

await it('resolves files, anchors and images and preserves external destinations', () => {
  const result = formatChangeLogExcerpt([
    '[Root](/docs/root.md) [Up](../guide.md?lang=en#intro) [Section](#section)',
    '![Diagram](./img/chart.svg) [Site](https://example.org/@docs)',
    '[Other](//example.org/docs) [Contact](mailto:user@example.org)'
  ].join('\n'), source)
  assert.ok(result.includes(`${repository}/blob/HEAD/docs/root.md`))
  assert.ok(result.includes(`${repository}/blob/HEAD/guide.md?lang=en#intro`))
  assert.ok(result.includes(`${repository}/blob/HEAD/CHANGELOG.md#section`))
  assert.ok(result.includes('https://raw.githubusercontent.com/example/project/HEAD/img/chart.svg'))
  assert.ok(result.includes('https://example.org/@docs'))
  assert.ok(result.includes('https://example.org/docs'))
  assert.ok(result.includes('mailto:user@example.org'))
})

await it('preserves copyable code while escaping HTML, mentions and raw references outside code', () => {
  const command = 'npm install @scope/pkg #123'
  const result = formatChangeLogExcerpt([
    'Use `Array<string>` or `@scope/pkg`.', '', '~~~sh', command, '~~~', '',
    '</details> @alice Fixes #42'
  ].join('\n'), source)
  assert.doesNotMatch(result, /<\/details>|@alice|Fixes #42/)
  const { document } = new JSDOM(createMarkdown()(result)).window
  assert.deepEqual([...document.querySelectorAll('code')].map(element => element.textContent.trim()), [
    'Array<string>', '@scope/pkg', command
  ])
})

await it('cuts before a generated link that would cross the excerpt limit', () => {
  const result = formatChangeLogExcerpt('Fixes #123 '.repeat(100), source)
  assert.ok(result.length <= 2002)
  assert.ok(result.endsWith('…'))
  assert.equal(result.match(/\[#123\]/g)?.length, result.match(/issues\/123\)/g)?.length)
  assert.ok(result.includes(`[#123](${repository}/issues/123)`))
})
