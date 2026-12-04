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
import type { Options } from '../../../options/Options.js'
import { DependencyType } from '../../../package-json/DependencyType.js'
import { SemVer } from '../../../semver/SemVer.js'
import { SemVerLevel } from '../../../semver/SemVerLevel.js'
import { extractPullRequestMetadata } from '../metadata/extractPullRequestMetadata.js'
import type { Release } from '../../releases/Release.js'
import type { ReleasesFetcher } from '../../releases/fetcher/ReleasesFetcher.js'
import { GitHubUrlOptimizer } from './GitHubUrlOptimizer.js'
import { PackageDiffsSectionCreator } from './PackageDiffsSectionCreator.js'
import { PullRequestBodyCreator } from './PullRequestBodyCreator.js'
import { ReleaseNotesSectionCreator } from './ReleaseNotesSectionCreator.js'

const outdatedPackage: OutdatedPackage = {
  name: '@example/dependency',
  currentVersion: SemVer.of('1.0.0'),
  newVersion: SemVer.of('2.0.0'),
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
    fetchReleaseNotes: true,
    releases: [],
    fetchCalls: 0,
    present: ['https://npmfs.com/compare/'],
    absent: ['[GitHub]', '## Release notes']
  }
]

await describe('PullRequestBodyCreator', async () => {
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
        fetchReleaseNotes: fixture.fetchReleaseNotes,
        prBodyGithubHost: 'togithub.com',
        prBodyNotes: fixture.bodyNotes
      } as Options
      const fetch = context.mock.fn<ReleasesFetcher['fetch']>(async () => fixture.releases)
      const urlOptimizer = new GitHubUrlOptimizer(options)
      const creator = new PullRequestBodyCreator({
        options,
        releasesFetcher: { fetch } as unknown as ReleasesFetcher,
        packageDiffsSectionCreator: new PackageDiffsSectionCreator(urlOptimizer),
        releaseNotesSectionCreator: new ReleaseNotesSectionCreator(urlOptimizer)
      })

      const body = await creator.create(outdatedPackage)

      assert.ok(body.startsWith('This PR updates these packages:'))
      assert.ok(body.includes(outdatedPackage.name))
      assert.deepEqual(extractPullRequestMetadata(body)?.packages, [{
        name: outdatedPackage.name,
        currentVersion: '1.0.0',
        newVersion: '2.0.0',
        level: SemVerLevel.Major
      }])
      assert.equal(fetch.mock.callCount(), fixture.fetchCalls)
      for (const text of fixture.present) assert.ok(body.includes(text), text)
      for (const text of fixture.absent) assert.ok(!body.includes(text), text)
    })
  }
})
