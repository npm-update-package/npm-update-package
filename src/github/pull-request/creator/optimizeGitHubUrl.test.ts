import assert from 'node:assert'
import {
  describe,
  it
} from 'node:test'
import { URL } from 'node:url'
import { each } from 'test-each'
import { optimizeGitHubUrl } from './optimizeGitHubUrl.js'

await describe('optimizeGitHubUrl', async () => {
  await describe('optimize', async () => {
    await describe('returns optimized URL', async () => {
      const inputs: Array<[url: string | URL, expected: string]> = [
        ['https://github.com/foo/', 'https://redirect.github.com/foo/'],
        [new URL('https://github.com/foo/'), 'https://redirect.github.com/foo/'],
        ['https://foo.github.com/bar/', 'https://foo.github.com/bar/'],
        [new URL('https://foo.github.com/bar/'), 'https://foo.github.com/bar/'],
        ['https://github.com.test/foo/', 'https://github.com.test/foo/'],
        [new URL('https://github.com.test/foo/'), 'https://github.com.test/foo/']
      ]
      each(inputs, ({ title }, [url, expected]) => {
        void it(title, () => {
          const actual = optimizeGitHubUrl(url)

          assert.strictEqual(actual.toString(), expected)
        })
      })
    })
  })
})
