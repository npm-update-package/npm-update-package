import assert from 'node:assert/strict'
import { it } from 'node:test'
import { GitRepository } from '../../../git/GitRepository.js'
import type { Options } from '../../../options/Options.js'
import { Npm } from '../../../package-manager/npm/Npm.js'
import { SemVer } from '../../../semver/SemVer.js'
import { Terminal } from '../../../terminal/Terminal.js'
import { ReleasesFetcher } from './ReleasesFetcher.js'

await it('ReleasesFetcher checks version bounds and skips tags without a release', async ({ mock }) => {
  const gitRepo = GitRepository.of('https://github.com/example/project')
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
  const fetcher = new ReleasesFetcher({
    options: { fetchInterval: 0 } as Options,
    packageManager
  })

  const releases = await fetcher.fetch({
    gitRepo,
    packageName: 'example',
    from: SemVer.of('1.1.0'),
    to: SemVer.of('2.0.0')
  })

  assert.deepEqual(getVersions.mock.calls.map(call => call.arguments), [['example']])
  assert.deepEqual(fetch.mock.calls.map(call => call.arguments), urls.map(url => [url]))
  assert.deepEqual(releases, [
    { tag: 'v1.1.0', url: urls[0] },
    { tag: 'v2.0.0', url: urls[2] }
  ])
})
