import assert from 'node:assert/strict'
import { it } from 'node:test'
import { parseGitRepository } from '../../../git/parseGitRepository.js'
import { Npm } from '../../../package-manager/npm/Npm.js'
import { parseSemVer } from '../../../semver/parseSemVer.js'
import { fetchReleases } from './fetchReleases.js'

await it('fetchReleases fills gaps within the version bounds and prefers existing releases', async ({ mock }) => {
  const gitRepo = parseGitRepository('https://github.com/example/project')
  assert.ok(gitRepo)
  const tags = ['v1.1.0', 'v1.1.1', 'v2.0.0']
  const urls = tags.map(tag => `https://github.com/example/project/releases/tag/${tag}`)
  const raw = 'https://raw.githubusercontent.com/example/project/HEAD/CHANGELOG.md'
  const fetch = mock.method(globalThis, 'fetch', async (url: string) => {
    if (url === raw) return new Response('## 1.1.1\nFix a bug\n## 2.0.0\nAlready linked')
    return new Response(undefined, { status: url.endsWith('/v1.1.1') ? 404 : 200 })
  })
  const packageManager = new Npm()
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
  assert.deepEqual(fetch.mock.calls.map(call => call.arguments[0]), [urls[0], urls[1], raw, urls[2]])
  assert.deepEqual(releases, [
    { tag: 'v1.1.0', url: urls[0] },
    { tag: 'v1.1.1', url: 'https://github.com/example/project/blob/HEAD/CHANGELOG.md', changes: 'Fix a bug' },
    { tag: 'v2.0.0', url: urls[2] }
  ])
})

await it('does not fetch a changelog solely for the current version or when version lookup fails', async ({ mock }) => {
  const gitRepo = parseGitRepository('https://github.com/example/project')
  assert.ok(gitRepo)
  const params = {
    gitRepo,
    packageName: 'example',
    from: parseSemVer('1.0.0'),
    to: parseSemVer('1.1.0'),
    fetchInterval: 0
  }
  const fetch = mock.method(globalThis, 'fetch', async (url: string) =>
    new Response(undefined, { status: url.endsWith('/v1.1.0') ? 200 : 404 }))
  const results = await fetchReleases({ getVersions: async () => ['1.0.0', '1.1.0'] }, params)
  assert.deepEqual(results.map(result => result.tag), ['v1.1.0'])
  const offline = await fetchReleases({ getVersions: async () => { throw new Error('Offline') } }, params)
  assert.deepEqual(offline, [])
  assert.equal(fetch.mock.callCount(), 2)
})
