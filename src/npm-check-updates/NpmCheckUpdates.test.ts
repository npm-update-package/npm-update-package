import assert from 'node:assert/strict'
import {
  mkdtemp,
  readFile,
  rm,
  writeFile
} from 'node:fs/promises'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import path from 'node:path'
import process from 'node:process'
import {
  after,
  beforeEach,
  describe,
  it,
  mock
} from 'node:test'
import nock from 'nock'
import type { OutdatedPackage } from '../core/OutdatedPackage.js'
import { LogLevel } from '../logger/LogLevel.js'
import type { Options } from '../options/Options.js'
import { OutdatedPullRequestStrategy } from '../outdated-package-processor/OutdatedPullRequestStrategy.js'
import { DependencyType } from '../package-json/DependencyType.js'
import { readPackageJson } from '../package-json/readPackageJson.js'
import { SemVer } from '../semver/SemVer.js'
import { SemVerLevel } from '../semver/SemVerLevel.js'

// Mock the CommonJS export before Node captures it as an ESM named import.
const require = createRequire(import.meta.url)
const ncu = require('npm-check-updates') as typeof import('npm-check-updates')
const runNcu = ncu.run
const run = mock.method(ncu, 'run', async () => { throw new Error('unexpected call to npm-check-updates') })
const { NpmCheckUpdates } = await import('./NpmCheckUpdates.js')

const options: Options = {
  commitMessage: 'Update {{{packageName}}}',
  dependencyTypes: [
    DependencyType.Dependencies,
    DependencyType.DevDependencies,
    DependencyType.PeerDependencies,
    DependencyType.BundledDependencies,
    DependencyType.OptionalDependencies
  ],
  draftPr: false,
  fetchInterval: 0,
  fetchReleaseNotes: false,
  githubToken: '',
  ignorePackages: ['ignored-package'],
  logLevel: LogLevel.Off,
  outdatedPrStrategy: OutdatedPullRequestStrategy.Recreate,
  prBodyGithubHost: 'github.com',
  prTitle: 'Update {{{packageName}}}'
}
const outdatedPackage: OutdatedPackage = {
  name: 'production-package',
  currentVersion: SemVer.of('^1.0.0'),
  newVersion: SemVer.of('^2.0.0'),
  level: SemVerLevel.Major,
  dependencyType: DependencyType.Dependencies
}

const originalDirectory = process.cwd()
const project = await mkdtemp(path.join(tmpdir(), 'npm-update-package-tests-'))
after(async () => {
  process.chdir(originalDirectory)
  await rm(project, { recursive: true, force: true })
})
await writeFile(path.join(project, 'package.json'), JSON.stringify({
  name: 'test-project',
  version: '1.0.0',
  dependencies: { 'production-package': '^1.0.0' },
  devDependencies: {
    'development-package': '1.0.0',
    'production-package': '^9.0.0'
  },
  peerDependencies: { 'peer-package': '1.0.0' },
  bundledDependencies: { 'bundled-package': '1.0.0' },
  optionalDependencies: { 'optional-package': '1.0.0' }
}))
await writeFile(path.join(project, 'package-lock.json'), '{}')
process.chdir(project)

await describe('NpmCheckUpdates', async () => {
  const checker = new NpmCheckUpdates(options)
  beforeEach(() => { run.mock.resetCalls() })

  await it('passes the requested dependency types and maps upgrades to their original dependency types', async () => {
    run.mock.mockImplementation(async () => ({
      'production-package': '^2.0.0',
      'development-package': '1.1.0',
      'peer-package': '1.0.1',
      'bundled-package': '1.0.1',
      'optional-package': '1.0.1'
    }))

    const result = await checker.check()

    assert.deepEqual(run.mock.calls.map(call => call.arguments), [[{
      jsonUpgraded: true,
      dep: 'prod,dev,peer,bundle,optional',
      reject: ['ignored-package'],
      deprecated: false
    }]])
    assert.deepEqual(result, [
      outdatedPackage,
      {
        name: 'development-package',
        currentVersion: SemVer.of('1.0.0'),
        newVersion: SemVer.of('1.1.0'),
        level: SemVerLevel.Minor,
        dependencyType: DependencyType.DevDependencies
      },
      {
        name: 'peer-package',
        currentVersion: SemVer.of('1.0.0'),
        newVersion: SemVer.of('1.0.1'),
        level: SemVerLevel.Patch,
        dependencyType: DependencyType.PeerDependencies
      },
      {
        name: 'bundled-package',
        currentVersion: SemVer.of('1.0.0'),
        newVersion: SemVer.of('1.0.1'),
        level: SemVerLevel.Patch,
        dependencyType: DependencyType.BundledDependencies
      },
      {
        name: 'optional-package',
        currentVersion: SemVer.of('1.0.0'),
        newVersion: SemVer.of('1.0.1'),
        level: SemVerLevel.Patch,
        dependencyType: DependencyType.OptionalDependencies
      }
    ])
  })

  await it('asks for a manifest update of only the selected package', async () => {
    run.mock.mockImplementation(async () => ({ [outdatedPackage.name]: '^2.0.0' }))

    assert.deepEqual(await checker.update(outdatedPackage), [outdatedPackage])
    assert.deepEqual(run.mock.calls.map(call => call.arguments), [[{
      jsonUpgraded: true,
      dep: 'prod,dev,peer,bundle,optional',
      filter: outdatedPackage.name,
      upgrade: true,
      deprecated: false
    }]])
  })

  await it('returns an empty list when there are no upgrades', async () => {
    run.mock.mockImplementation(async () => ({}))

    assert.deepEqual(await checker.check(), [])
  })

  await it('rejects output that is not a dependency-version map', async () => {
    run.mock.mockImplementation(() => Promise.resolve())

    await assert.rejects(checker.check(), /npm-check-updates has outputted unexpected result/)
  })

  await it('rejects a package absent from the manifest', async () => {
    run.mock.mockImplementation(async () => ({ 'missing-package': '2.0.0' }))

    await assert.rejects(checker.check(), /Failed to running npm-check-updates.*missing-package/)
  })

  await it('rejects a result that does not upgrade the current version', async () => {
    run.mock.mockImplementation(async () => ({ [outdatedPackage.name]: '^1.0.0' }))

    await assert.rejects(checker.check(), /Failed to running npm-check-updates.*production-package/)
  })

  await it('writes an update for a selected peer-only dependency', async (context) => {
    const registry = 'http://registry.test'
    const manifestPath = path.join(project, 'package.json')
    const originalManifest = await readFile(manifestPath)
    context.after(async () => {
      nock.cleanAll()
      nock.enableNetConnect()
      await writeFile(manifestPath, originalManifest)
    })
    nock.disableNetConnect()
    nock(registry).persist().get('/peer-package').reply(200, {
      'dist-tags': { latest: '1.1.0' },
      versions: { '1.1.0': { version: '1.1.0' } }
    })
    run.mock.mockImplementation(async (runOptions) => await runNcu({ ...runOptions, registry, retry: 0 }))

    const peerChecker = new NpmCheckUpdates({ ...options, dependencyTypes: [DependencyType.PeerDependencies] })
    const candidates = await peerChecker.check()
    assert.deepEqual(candidates.map(({ name, newVersion }) => [name, newVersion.version]), [['peer-package', '1.1.0']])
    const [candidate] = candidates
    assert.ok(candidate !== undefined)

    assert.deepEqual(await peerChecker.update(candidate), [candidate])
    const updated = await readPackageJson(manifestPath)
    assert.deepEqual(updated.peerDependencies, { 'peer-package': '1.1.0' })
  })

  await it('continues to exclude deprecated releases and preserves the packageManager field', async (context) => {
    const registry = 'http://registry.test'
    const manifestPath = path.join(project, 'package.json')
    const originalManifest = await readFile(manifestPath)
    const manifest = {
      name: 'test-project',
      version: '1.0.0',
      packageManager: 'npm@9.0.0',
      devDependencies: { npm: '9.0.0' }
    }
    await writeFile(manifestPath, JSON.stringify(manifest, undefined, 2))
    context.after(async () => {
      nock.cleanAll()
      nock.enableNetConnect()
      await writeFile(manifestPath, originalManifest)
    })
    nock.disableNetConnect()
    nock(registry).persist().get('/npm').reply(200, {
      'dist-tags': { latest: '11.0.0' },
      versions: {
        '10.0.0': { version: '10.0.0' },
        '11.0.0': { version: '11.0.0', deprecated: 'Deprecated release' }
      }
    })
    run.mock.mockImplementation(async (runOptions) => await runNcu({ ...runOptions, registry, retry: 0 }))

    const candidates = await checker.check()
    assert.deepEqual(candidates.map(({ name, newVersion }) => [name, newVersion.version]), [['npm', '10.0.0']])
    const [candidate] = candidates
    assert.ok(candidate !== undefined)

    assert.deepEqual(await checker.update(candidate), [candidate])
    assert.deepEqual(JSON.parse(await readFile(manifestPath, 'utf8')), {
      ...manifest,
      devDependencies: { npm: '10.0.0' }
    })
  })
})
