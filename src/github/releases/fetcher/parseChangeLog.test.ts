import assert from 'node:assert/strict'
import { it } from 'node:test'
import { parseChangeLog } from './parseChangeLog.js'

it('recognizes version headings and keeps subheadings and fenced examples within a release', async () => {
  const markdown = [
    '# Changelog', '## [Unreleased]', 'Future', '## [v2.0.0](https://example.com) (2026-01-01)',
    '### Fixed', '- First fix', '', '```md', '## 8.0.0', '```', '',
    '## [1.2.0] - 2025-12-01', 'Second fix', '## v1.1.0', 'Third fix',
    '## 1.1.0', 'Duplicate', '## 1.0.1', '## 1.0.0', 'Initial', '## Credits', 'Thanks'
  ].join('\r\n')
  const entries = await parseChangeLog(markdown)
  assert.deepEqual([...entries], [
    ['v2.0.0', '### Fixed\n- First fix\n\n```md\n## 8.0.0\n```'],
    ['v1.2.0', 'Second fix'],
    ['v1.1.0', 'Third fix'],
    ['v1.0.0', 'Initial']
  ])
})

it('ignores prose, unrecognized versions and unreleased sections', async () => {
  const entries = await parseChangeLog('See 2.0.0\n## 2.x\nUnpublished\n## [Unreleased]\nNew')
  assert.equal(entries.size, 0)
})
