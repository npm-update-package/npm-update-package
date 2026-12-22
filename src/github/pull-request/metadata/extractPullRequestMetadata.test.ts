import assert from 'node:assert'
import {
  describe,
  it
} from 'node:test'
import { each } from 'test-each'
import { extractPullRequestMetadata } from './extractPullRequestMetadata.js'

await describe('extractPullRequestMetadata', async () => {
  const body = `<div id="npm-update-package-metadata">

\`\`\`json
{
  "version": "1.0.0",
  "packages": [
    {
      "name": "@npm-update-package/example",
      "level": "major",
      "currentVersion": "1.0.0",
      "newVersion": "2.0.0"
    }
  ]
}
\`\`\`

</div>`

  await it('returns PullRequestMetadata if body contains metadata', () => {
    const actual = extractPullRequestMetadata(body)

    assert.deepStrictEqual(actual, {
      version: '1.0.0',
      packages: [
        {
          name: '@npm-update-package/example',
          level: 'major',
          currentVersion: '1.0.0',
          newVersion: '2.0.0'
        }
      ]
    })
  })

  await it('reads metadata after an unclosed code fence with LF or CRLF line endings', () => {
    const markdown = ['## Notes', '', '```sh', 'npm test', '', body, '', '---', 'Footer'].join('\n')
    for (const input of [markdown, markdown.replaceAll('\n', '\r\n')]) {
      assert.strictEqual(extractPullRequestMetadata(input)?.packages[0]?.name, '@npm-update-package/example')
    }
  })

  await it('rejects duplicate markers even if only one block is valid', () => {
    const marker = '<div id="npm-update-package-metadata">'
    for (const input of [marker + '\n' + body, body + '\n' + marker, body + '\n' + body]) {
      assert.strictEqual(extractPullRequestMetadata(input), undefined)
    }
  })

  await it('rejects malformed blocks and invalid JSON', () => {
    for (const input of [
      body.replace('```json', '```'),
      body.replace('\n```\n', '\n'),
      body.replace('</div>', ''),
      body.replace('"version"', 'version'),
      '> ' + body
    ]) {
      assert.strictEqual(extractPullRequestMetadata(input), undefined)
    }
  })

  await describe('returns undefined if body does not contain metadata', async () => {
    const inputs: string[] = [
      '',
      `<div id="npm-update-package-metadata">

\`\`\`json
{}
\`\`\`

</div>`
    ]
    each(inputs, ({ title }, body) => {
      void it(title, () => {
        const actual = extractPullRequestMetadata(body)

        assert.strictEqual(actual, undefined)
      })
    })
  })
})
