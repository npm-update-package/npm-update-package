import assert from 'node:assert/strict'
import { it } from 'node:test'
import timers from 'node:timers/promises'
import { parseGitRepository } from '../../../git/parseGitRepository.js'
import { Npm } from '../../../package-manager/npm/Npm.js'
import { parseSemVer } from '../../../semver/parseSemVer.js'
import { fetchReleases } from './fetchReleases.js'

await it('checks only GitHub release pages after the current version through the target', async ({ mock }) => {
  const gitRepo = parseGitRepository('https://github.com/example/project')
  assert.ok(gitRepo)
  const releaseUrl = 'https://github.com/example/project/releases/tag/v2.0.0'
  const patchUrl = 'https://github.com/example/project/releases/tag/v1.1.1'
  const fetch = mock.method(globalThis, 'fetch', async (url: string) => new Response(url))
  const packageManager = new Npm()
  const getVersions = mock.method(packageManager, 'getVersions', async () => [
    '1.0.0', '1.1.0', '1.1.1', '2.0.0', '2.1.0', 'invalid'
  ])

  const delay = mock.method(timers, 'setTimeout', async () => {})
  const releases = await fetchReleases(packageManager, {
    gitRepo,
    packageName: 'example',
    from: parseSemVer('1.1.0'),
    to: parseSemVer('2.0.0')
  })

  assert.deepEqual(delay.mock.calls.map(call => call.arguments), [[1000]])
  assert.deepEqual(getVersions.mock.calls.map(call => call.arguments), [['example']])
  assert.deepEqual(fetch.mock.calls.map(call => call.arguments[0]), [patchUrl, releaseUrl])
  assert.deepEqual(releases, [
    { tag: 'v1.1.1', url: patchUrl },
    { tag: 'v2.0.0', url: releaseUrl }
  ])
})

await it('does not check release pages for the current version or when version lookup fails', async ({ mock }) => {
  const gitRepo = parseGitRepository('https://github.com/example/project')
  assert.ok(gitRepo)
  const params = {
    gitRepo,
    packageName: 'example',
    from: parseSemVer('1.0.0'),
    to: parseSemVer('1.1.0')
  }
  const fetch = mock.method(globalThis, 'fetch', async () => new Response())
  const results = await fetchReleases({ getVersions: async () => ['1.0.0'] }, params)
  assert.deepEqual(results, [])
  const offline = await fetchReleases({ getVersions: async () => { throw new Error('Offline') } }, params)
  assert.deepEqual(offline, [])
  assert.equal(fetch.mock.callCount(), 0)
})

await it('discards the release page after checking its status', async ({ mock }) => {
  const gitRepo = parseGitRepository('https://github.com/example/project')
  assert.ok(gitRepo)
  mock.method(timers, 'setTimeout', async () => {})
  const cancelRelease = mock.fn()
  const release = new Response(new ReadableStream<Uint8Array>({ cancel: cancelRelease }))
  mock.method(globalThis, 'fetch', async () => release)

  const releases = await fetchReleases({ getVersions: async () => ['2.0.0'] }, {
    gitRepo,
    packageName: 'example',
    from: parseSemVer('1.0.0'),
    to: parseSemVer('2.0.0')
  })

  assert.deepEqual(releases, [{ tag: 'v2.0.0', url: 'https://github.com/example/project/releases/tag/v2.0.0' }])
  assert.equal(cancelRelease.mock.callCount(), 1)
})
