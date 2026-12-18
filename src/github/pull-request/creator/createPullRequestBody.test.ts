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
import type { OutdatedPackage } from '../../../core/OutdatedPackage.js'
import type { PackageRuleConfig } from '../../../options/PackageRules.js'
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
const compareLink = 'https://togithub.com/example/dependency/compare/v1.0.0...v2.0.0'
const releaseLink = 'https://togithub.com/example/dependency/releases/tag/v2.0.0'
const notes = 'Review the migration guide.'

const cases: Array<{
  title: string
  repository?: string
  fetchReleaseNotes: boolean
  packageRules?: PackageRuleConfig[]
  releases: Release[]
  fetchCalls: number
  bodyNotes?: string
  present: string[]
  absent: string[]
}> = [
  {
    title: 'includes release notes, the GitHub comparison, and custom notes',
    repository: githubRepository,
    fetchReleaseNotes: true,
    releases: [release],
    fetchCalls: 1,
    bodyNotes: notes,
    present: [compareLink, releaseLink, notes],
    absent: []
  },
  {
    title: 'omits the release section if no releases were found',
    repository: githubRepository,
    fetchReleaseNotes: true,
    releases: [],
    fetchCalls: 1,
    present: [compareLink],
    absent: ['## Release notes', notes]
  },
  {
    title: 'does not fetch release notes when disabled',
    repository: githubRepository,
    fetchReleaseNotes: false,
    releases: [release],
    fetchCalls: 0,
    present: [compareLink],
    absent: ['## Release notes']
  },
  {
    title: 'uses the last explicit matching rule to enable release notes when disabled globally',
    repository: githubRepository,
    fetchReleaseNotes: false,
    packageRules: [
      { matchPackageNames: ['*'], fetchReleaseNotes: false },
      { matchPackageNames: [outdatedPackage.name], fetchReleaseNotes: true },
      { matchPackageNames: ['@example/*'], groupName: 'Example' },
      { matchPackageNames: ['other'], fetchReleaseNotes: false }
    ],
    releases: [release],
    fetchCalls: 1,
    present: [compareLink, releaseLink],
    absent: []
  },
  {
    title: 'uses package comparison links when there is no repository',
    fetchReleaseNotes: true,
    releases: [],
    fetchCalls: 0,
    present: ['https://npmfs.com/compare/'],
    absent: ['[GitHub]', '## Release notes']
  },
  {
    title: 'does not fetch GitHub releases for a non-GitHub repository',
    repository: 'https://gitlab.com/example/dependency',
    fetchReleaseNotes: false,
    packageRules: [{ matchPackageNames: ['*'], fetchReleaseNotes: true }],
    releases: [],
    fetchCalls: 0,
    present: ['https://npmfs.com/compare/'],
    absent: ['[GitHub]', '## Release notes']
  }
]

await describe('createPullRequestBody', async () => {
  await it('skips release lookups only for matching packages in a group and keeps their update details', async context => {
    const originalDirectory = process.cwd()
    const directory = await mkdtemp(path.join(tmpdir(), 'npm-update-package-group-body-'))
    context.after(async () => {
      process.chdir(originalDirectory)
      await rm(directory, { recursive: true, force: true })
    })
    const runtime = { ...outdatedPackage, name: 'express' }
    const types = { ...outdatedPackage, name: '@types/express' }
    for (const { name } of [runtime, types]) {
      const installed = path.join(directory, 'node_modules', name)
      await mkdir(installed, { recursive: true })
      await writeFile(path.join(installed, 'package.json'), JSON.stringify({
        name, version: '2.0.0', repository: githubRepository
      }))
    }
    process.chdir(directory)
    const getVersions = context.mock.fn(async (_name: string) => ['2.0.0'])
    const fetch = context.mock.method(globalThis, 'fetch', async () => new Response())
    const body = await createPullRequestBody({ name: 'Express', packages: [types, runtime] }, {
      fetchInterval: 0,
      fetchReleaseNotes: true,
      packageRules: [{ matchPackageNames: ['@types/*'], fetchReleaseNotes: false }],
      prBodyGithubHost: 'togithub.com'
    }, { getVersions })

    assert.deepEqual(getVersions.mock.calls.map(call => call.arguments), [['express']])
    assert.equal(fetch.mock.callCount(), 1)
    assert.ok(body.includes('/package/@types/express/v/1.0.0'))
    assert.ok(body.includes('/package/@types/express/v/2.0.0'))
    const [beforeRuntime, runtimeSection] = body.split('## express\n', 2)
    assert.ok(beforeRuntime?.includes(compareLink))
    assert.ok(!beforeRuntime?.includes(releaseLink))
    assert.ok(runtimeSection?.includes(releaseLink))
  })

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
        fetchInterval: 0,
        fetchReleaseNotes: fixture.fetchReleaseNotes,
        ...(fixture.packageRules !== undefined && { packageRules: fixture.packageRules }),
        prBodyGithubHost: 'togithub.com',
        ...(fixture.bodyNotes !== undefined && { prBodyNotes: fixture.bodyNotes })
      }
      const getVersions = context.mock.fn(async () => ['2.0.0'])
      const fetch = context.mock.method(globalThis, 'fetch', async () => {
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
      assert.equal(getVersions.mock.callCount(), fixture.fetchCalls)
      assert.equal(fetch.mock.callCount(), fixture.fetchCalls)
      for (const text of fixture.present) assert.ok(body.includes(text), text)
      for (const text of fixture.absent) assert.ok(!body.includes(text), text)
    })
  }
})
