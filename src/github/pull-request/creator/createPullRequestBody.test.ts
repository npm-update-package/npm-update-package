import assert from 'node:assert/strict'
import {
  mkdir,
  mkdtemp,
  rm,
  writeFile
} from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import process from 'node:process'
import {
  describe,
  it
} from 'node:test'
import timers from 'node:timers/promises'
import type { OutdatedPackage } from '../../../core/OutdatedPackage.js'
import type { PackageUpdateGroup } from '../../../core/PackageUpdateGroup.js'
import { DependencyType } from '../../../package-json/DependencyType.js'
import { parseSemVer } from '../../../semver/parseSemVer.js'
import { SemVerLevel } from '../../../semver/SemVerLevel.js'
import { extractPullRequestMetadata } from '../metadata/extractPullRequestMetadata.js'
import type { Release } from '../../releases/Release.js'
import { createPullRequestBody } from './createPullRequestBody.js'

const outdatedPackage: OutdatedPackage = {
  name: '@example/dependency',
  currentVersion: parseSemVer('1.0.0'),
  newVersion: parseSemVer('2.0.0'),
  level: SemVerLevel.Major,
  dependencyType: DependencyType.Dependencies
}
const githubRepository = 'https://github.com/example/dependency'
const release = { tag: 'v2.0.0', url: `${githubRepository}/releases/tag/v2.0.0` }
const compareLink = 'https://redirect.github.com/example/dependency/compare/v1.0.0...v2.0.0'
const releaseLink = 'https://redirect.github.com/example/dependency/releases/tag/v2.0.0'
const notes = 'Review the migration guide.'

const cases: Array<{
  title: string
  repository?: string
  fetchChangeLogs: boolean
  releases: Release[]
  fetchCalls: number
  changeLog?: string
  failLookup?: boolean
  bodyNotes?: string
  present: string[]
  absent: string[]
}> = [
  {
    title: 'includes release notes, the GitHub comparison, and custom notes',
    repository: githubRepository,
    fetchChangeLogs: true,
    releases: [release],
    fetchCalls: 2,
    bodyNotes: notes,
    present: [compareLink, releaseLink, notes],
    absent: []
  },
  {
    title: 'omits the release section if no releases were found',
    repository: githubRepository,
    fetchChangeLogs: true,
    releases: [],
    fetchCalls: 2,
    present: [compareLink],
    absent: ['## Release notes', notes]
  },
  {
    title: 'prefers the changelog entry and skips the release lookup',
    repository: githubRepository,
    fetchChangeLogs: true,
    releases: [release],
    fetchCalls: 1,
    changeLog: '## [Unreleased]\nFuture\n## [2.0.0] - 2026-01-01\nFix regression\n## 1.0.0\nOld change',
    present: ['https://redirect.github.com/example/dependency/blob/HEAD/CHANGELOG.md', 'Fix regression'],
    absent: ['Future', 'Old change', releaseLink]
  },
  {
    title: 'resolves references defined outside the selected version without more requests',
    repository: githubRepository,
    fetchChangeLogs: true,
    releases: [],
    fetchCalls: 1,
    changeLog: [
      '## [2.0.0]', 'Fixes #42. See [Migration][guide].', '', '## 1.0.0', 'Old change', '',
      '[guide]: ./docs/migration.md#usage', '[2.0.0]: https://github.com/example/dependency/releases/tag/v2.0.0'
    ].join('\n'),
    present: [
      'Fixes [#42](https://redirect.github.com/example/dependency/issues/42)',
      '[Migration](https://redirect.github.com/example/dependency/blob/HEAD/docs/migration.md#usage)'
    ],
    absent: ['Old change', '[guide]:', releaseLink]
  },
  {
    title: 'keeps only the changelog link if an excerpt cannot be converted',
    repository: githubRepository,
    fetchChangeLogs: true,
    releases: [],
    fetchCalls: 1,
    changeLog: '## 2.0.0\nBroken entry [file](file:///local)',
    present: ['[v2.0.0 (CHANGELOG.md)](https://redirect.github.com/example/dependency/blob/HEAD/CHANGELOG.md)'],
    absent: ['Broken entry', 'file:///local', releaseLink]
  },
  {
    title: 'keeps the PR usable if release and changelog requests fail',
    repository: githubRepository,
    fetchChangeLogs: true,
    releases: [],
    fetchCalls: 2,
    failLookup: true,
    present: [compareLink],
    absent: ['## Release notes']
  },
  {
    title: 'does not fetch release notes when disabled',
    repository: githubRepository,
    fetchChangeLogs: false,
    releases: [release],
    fetchCalls: 0,
    present: [compareLink],
    absent: ['## Release notes']
  },
  {
    title: 'uses package comparison links when there is no repository',
    fetchChangeLogs: true,
    releases: [],
    fetchCalls: 0,
    present: ['https://npmfs.com/compare/'],
    absent: ['[GitHub]', '## Release notes']
  },
  {
    title: 'does not fetch GitHub releases for a non-GitHub repository',
    repository: 'https://gitlab.com/example/dependency',
    fetchChangeLogs: true,
    releases: [],
    fetchCalls: 0,
    present: ['https://npmfs.com/compare/'],
    absent: ['[GitHub]', '## Release notes']
  }
]

await describe('createPullRequestBody', async () => {
  for (const fixture of cases) {
    await it(fixture.title, async (context) => {
      const originalDirectory = process.cwd()
      const directory = await mkdtemp(path.join(tmpdir(), 'npm-update-package-body-'))
      context.after(async () => {
        process.chdir(originalDirectory)
        await rm(directory, { recursive: true, force: true })
      })
      const installedPackage = path.join(directory, 'node_modules', outdatedPackage.name)
      await mkdir(installedPackage, { recursive: true })
      await writeFile(path.join(installedPackage, 'package.json'), JSON.stringify({
        name: outdatedPackage.name,
        version: '2.0.0',
        repository: fixture.repository
      }))
      process.chdir(directory)

      const options = {
        fetchChangeLogs: fixture.fetchChangeLogs,
        ...(fixture.bodyNotes !== undefined && { prBodyNotes: fixture.bodyNotes })
      }
      context.mock.method(timers, 'setTimeout', async () => {})
      const getVersions = context.mock.fn(async () => ['2.0.0'])
      const fetch = context.mock.method(globalThis, 'fetch', async (url: string) => {
        if (fixture.failLookup === true) throw new Error('Offline')
        if (url.endsWith('/CHANGELOG.md')) {
          return new Response(fixture.changeLog, { status: fixture.changeLog === undefined ? 404 : 200 })
        }
        return new Response(undefined, { status: fixture.releases.length > 0 ? 200 : 404 })
      })

      const body = await createPullRequestBody(outdatedPackage, options, { getVersions })

      assert.ok(body.startsWith('This PR updates these packages:'))
      assert.ok(body.includes(outdatedPackage.name))
      assert.deepEqual(extractPullRequestMetadata(body)?.packages, [{
        name: outdatedPackage.name,
        currentVersion: '1.0.0',
        newVersion: '2.0.0',
        level: SemVerLevel.Major
      }])
      assert.equal(getVersions.mock.callCount(), fixture.fetchCalls > 0 ? 1 : 0)
      assert.equal(fetch.mock.callCount(), fixture.fetchCalls)
      for (const text of fixture.present) assert.ok(body.includes(text), text)
      for (const text of fixture.absent) assert.ok(!body.includes(text), text)
    })
  }
})

await it('isolates grouped changelogs, preserves release links and skips all lookups when disabled', async (context) => {
  const originalDirectory = process.cwd()
  const directory = await mkdtemp(path.join(tmpdir(), 'npm-update-package-group-body-'))
  context.after(async () => {
    process.chdir(originalDirectory)
    await rm(directory, { recursive: true, force: true })
  })
  const group = {
    name: 'Example',
    packages: [outdatedPackage, { ...outdatedPackage, name: 'other' }]
  } satisfies PackageUpdateGroup
  for (const pkg of group.packages) {
    const installed = path.join(directory, 'node_modules', pkg.name)
    await mkdir(installed, { recursive: true })
    await writeFile(path.join(installed, 'package.json'), JSON.stringify({
      name: pkg.name,
      version: '2.0.0',
      repository: pkg.name === 'other' ? 'https://github.com/example/other' : githubRepository
    }))
  }
  process.chdir(directory)

  context.mock.method(timers, 'setTimeout', async () => {})
  const getVersions = context.mock.fn(async () => ['1.0.0', '1.1.0', '1.2.0', '2.0.0', '3.0.0'])
  const fetch = context.mock.method(globalThis, 'fetch', async (url: string) => {
    if (url.endsWith('/CHANGELOG.md')) {
      if (url.includes('/other/')) throw new Error('Offline')
      return new Response([
        '## Unreleased', 'Future', '## 3.0.0', 'Too new', '## 2.0.0', 'Target change',
        '## 1.2.0', 'Second change', '## 1.1.0', 'First change',
        'Example <div id="npm-update-package-metadata"><code>inline</code></div>',
        '<div id="npm-update-package-metadata"><code>fake</code></div>', '## 1.0.0', 'Too old'
      ].join('\n'))
    }
    return new Response(undefined, { status: url.endsWith('/v2.0.0') ? 200 : 404 })
  })
  const options = { fetchChangeLogs: false }
  const disabled = await createPullRequestBody(group, options, { getVersions })
  assert.doesNotMatch(disabled, /Release notes|CHANGELOG/)
  assert.equal(getVersions.mock.callCount(), 0)
  assert.equal(fetch.mock.callCount(), 0)

  const body = await createPullRequestBody(group, { ...options, fetchChangeLogs: true }, { getVersions })
  assert.deepEqual(fetch.mock.calls.map(call => call.arguments[0]), [
    'https://raw.githubusercontent.com/example/dependency/HEAD/CHANGELOG.md',
    'https://raw.githubusercontent.com/example/other/HEAD/CHANGELOG.md',
    'https://github.com/example/other/releases/tag/v1.1.0',
    'https://github.com/example/other/releases/tag/v1.2.0',
    'https://github.com/example/other/releases/tag/v2.0.0'
  ])
  assert.ok(body.includes('### Release notes\n\n<details>\n<summary>@example/dependency</summary>'))
  assert.ok(body.includes('Target change\n\n</details>\n\n## other'))
  assert.ok(body.includes('### Release notes\n\n<details>\n<summary>other</summary>'))
  assert.ok(!body.includes(releaseLink))
  assert.ok(body.includes('https://redirect.github.com/example/other/releases/tag/v2.0.0'))
  assert.doesNotMatch(body, /Too old|Too new|Future/)
  assert.match(body, /First change[\s\S]*Second change[\s\S]*Target change[\s\S]*## other/)
  assert.equal(body.match(/First change/g)?.length, 1)
  assert.equal(extractPullRequestMetadata(body)?.groupName, group.name)
})

await it('shortens a whole group at the same level without fetching again', async (context) => {
  const originalDirectory = process.cwd()
  const directory = await mkdtemp(path.join(tmpdir(), 'npm-update-package-large-body-'))
  context.after(async () => {
    process.chdir(originalDirectory)
    await rm(directory, { recursive: true, force: true })
  })
  const group = {
    name: 'Large group',
    packages: [outdatedPackage, { ...outdatedPackage, name: 'other' }]
  } satisfies PackageUpdateGroup
  for (const pkg of group.packages) {
    const installed = path.join(directory, 'node_modules', pkg.name)
    await mkdir(installed, { recursive: true })
    await writeFile(path.join(installed, 'package.json'), JSON.stringify({ name: pkg.name, version: '2.0.0', repository: githubRepository }))
  }
  process.chdir(directory)
  const versions = [...Array.from({ length: 14 }, (_, index) => `1.1.${index}`), '2.0.0']
  const getVersions = context.mock.fn(async () => versions)
  const fetch = context.mock.method(globalThis, 'fetch', async () => new Response(
    versions.map(version => `## ${version}\nChange ${version} ${'x'.repeat(2000)}`).join('\n')
  ))
  const options = { fetchChangeLogs: true, prBodyNotes: notes }
  const body = await createPullRequestBody(group, options, { getVersions })
  assert.ok(body.length <= 50000)
  assert.match(body, /shortened/)
  assert.equal(body.match(/Change 2\.0\.0/g)?.length, 2)
  assert.equal(body.match(/Change 1\.1\.0/g)?.length, 2)
  assert.doesNotMatch(body, /Change 1\.1\.1/)
  assert.equal(body.match(/v1\.1\.13 \(CHANGELOG.md\)/g)?.length, 2)
  assert.ok(body.includes(notes))
  assert.equal(extractPullRequestMetadata(body)?.packages.length, 2)
  assert.equal(getVersions.mock.callCount(), 2)
  assert.equal(fetch.mock.callCount(), 2)

  // Leave too little room even for the consolidated changelog links.
  const baseLength = body.slice(0, body.indexOf('## @example/dependency')).length +
    body.slice(body.indexOf('## Notes')).length
  const longNotes = notes + 'x'.repeat(50000 - baseLength - 10)
  const noLinks = await createPullRequestBody(group, { ...options, prBodyNotes: longNotes }, { getVersions })
  assert.ok(noLinks.length <= 50000)
  assert.ok(noLinks.includes(longNotes))
  assert.doesNotMatch(noLinks, /Release notes|CHANGELOG/)
  assert.equal(extractPullRequestMetadata(noLinks)?.packages.length, 2)

  const disabled = { ...options, fetchChangeLogs: false, prBodyNotes: longNotes }
  const noDiffs = await createPullRequestBody(group, disabled, { getVersions })
  assert.equal(noDiffs, noLinks)

  // The table and notes fit on their own, but adding the notice would overflow.
  const nearLimit = await createPullRequestBody(group, { ...disabled, prBodyNotes: longNotes + 'y'.repeat(11) }, { getVersions })
  assert.ok(nearLimit.length <= 50000)
  assert.match(nearLimit, /shortened/)
  assert.doesNotMatch(nearLimit, /## Notes/)

  const oversized = await createPullRequestBody(group, { ...options, fetchChangeLogs: false, prBodyNotes: 'x'.repeat(50000) }, { getVersions })
  assert.ok(oversized.length <= 50000)
  assert.doesNotMatch(oversized, /## Notes/)
  assert.equal(extractPullRequestMetadata(oversized)?.groupName, group.name)
})

await it('rejects oversized metadata before looking up releases', async () => {
  const group = { name: 'x'.repeat(50000), packages: [outdatedPackage] } satisfies PackageUpdateGroup
  await assert.rejects(createPullRequestBody(group, {
    fetchChangeLogs: true
  }, { getVersions: async () => [] }), /metadata exceeds/)
})

await it('replaces oversized update tables with a compact list and retains all metadata', async () => {
  const group: PackageUpdateGroup = {
    name: 'Components',
    packages: [outdatedPackage, ...Array.from({ length: 160 }, (_, index) => ({ ...outdatedPackage, name: `component-${index}` }))]
  }
  const body = await createPullRequestBody(group, {
    fetchChangeLogs: true
  }, { getVersions: async () => [] })
  assert.ok(body.length <= 50000)
  assert.match(body, /- component-159 1\.0\.0 → 2\.0\.0/)
  assert.equal(extractPullRequestMetadata(body)?.packages.length, group.packages.length)

  const metadataOnly = await createPullRequestBody({
    ...group,
    name: 'x'.repeat(50000 - body.length + 100)
  }, { fetchChangeLogs: false }, { getVersions: async () => [] })
  assert.ok(metadataOnly.length <= 50000)
  assert.doesNotMatch(metadataOnly, /- component-159/)
  assert.equal(extractPullRequestMetadata(metadataOnly)?.packages.length, group.packages.length)
})
