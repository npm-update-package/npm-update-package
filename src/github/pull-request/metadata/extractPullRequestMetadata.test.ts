import noop from 'lodash/noop.js'
import assert from 'node:assert'
import {
  describe,
  it
} from 'node:test'
import { each } from 'test-each'
import { logger } from '../../../logger/logger.js'
import { extractPullRequestMetadata } from './extractPullRequestMetadata.js'

await describe('extractPullRequestMetadata', async () => {
  await it('identifies the pull request in a warning for malformed metadata', ({ mock }) => {
    const warn = mock.method(logger, 'warn', noop)
    const body = `<div id="npm-update-package-metadata">

\`\`\`json
invalid json
\`\`\`

</div>`

    assert.strictEqual(extractPullRequestMetadata(body, 42), undefined)
    assert.deepStrictEqual(warn.mock.calls[0]?.arguments, ['Pull request #42 metadata contains invalid JSON.'])
  })

  await it('returns PullRequestMetadata if body contains metadata', () => {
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

  await describe('returns undefined if body does not contain metadata', async () => {
    const inputs: string[] = [
      '',
      `<div id="npm-update-package-metadata">

\`\`\`json
{}
\`\`\`

</div>`,
      `<div id="npm-update-package-metadata">

\`\`\`json
invalid json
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
