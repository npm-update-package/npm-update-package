import assert from 'node:assert/strict'
import { it } from 'node:test'
import { parseGitRepository } from '../../../git/parseGitRepository.js'
import { Npm } from '../../../package-manager/npm/Npm.js'
import { parseSemVer } from '../../../semver/parseSemVer.js'
import { Terminal } from '../../../terminal/Terminal.js'
import { fetchReleases } from './fetchReleases.js'

await it('fetchReleases checks version bounds and skips tags without a release', async ({ mock }) => {
  const gitRepo = parseGitRepository('https://github.com/example/project')
  assert.ok(gitRepo)
  const tags = ['v1.1.0', 'v1.1.1', 'v2.0.0']
  const urls = tags.map(tag => `https://github.com/example/project/releases/tag/${tag}`)
  const fetch = mock.method(globalThis, 'fetch', async (url: string) => {
    assert.ok(urls.includes(url), url)
    return new Response(undefined, { status: url.endsWith('/v1.1.1') ? 404 : 200 })
  })
  const packageManager = new Npm(new Terminal())
  const getVersions = mock.method(packageManager, 'getVersions', async () => [
    '1.0.0', '1.1.0', '1.1.1', '2.0.0', '2.1.0', 'invalid'
  ])

  const releases = await fetchReleases(packageManager, {
    gitRepo,
    packageName: 'example',
    from: parseSemVer('1.1.0'),
    to: parseSemVer('2.0.0'),
    fetchInterval: 0
  })

  assert.deepEqual(getVersions.mock.calls.map(call => call.arguments), [['example']])
  assert.deepEqual(fetch.mock.calls.map(call => call.arguments), urls.map(url => [url]))
  assert.deepEqual(releases, [
    { tag: 'v1.1.0', url: urls[0] },
    { tag: 'v2.0.0', url: urls[2] }
  ])
})
