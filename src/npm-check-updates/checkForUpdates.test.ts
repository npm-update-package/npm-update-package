import assert from 'node:assert/strict'
import {
  mkdtemp,
  readFile,
  rm,
  writeFile
} from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import process from 'node:process'
import {
  after,
  beforeEach,
  describe,
  it
} from 'node:test'
import nock from 'nock'
import { mockNpmCheckUpdates } from '../../test/mockNpmCheckUpdates.js'
import type { OutdatedPackage } from '../core/OutdatedPackage.js'
import { createPullRequestMetadata } from '../github/pull-request/metadata/createPullRequestMetadata.js'
import { LogLevel } from '../logger/LogLevel.js'
import type { Options } from '../options/Options.js'
import { OutdatedPullRequestStrategy } from '../outdated-package-processor/OutdatedPullRequestStrategy.js'
import { DependencyType } from '../package-json/DependencyType.js'
import { readPackageJson } from '../package-json/readPackageJson.js'
import { parseSemVer } from '../semver/parseSemVer.js'
import { SemVerLevel } from '../semver/SemVerLevel.js'

const options: Options = {
  alignTypes: true,
  dependencyTypes: [
    DependencyType.Dependencies,
    DependencyType.DevDependencies,
    DependencyType.PeerDependencies,
    DependencyType.OptionalDependencies
  ],
  draftPr: false,
  fetchChangeLogs: false,
  githubToken: '',
  ignoreDeps: ['ignored-package'],
  labels: ['npm-update-package'],
  logLevel: LogLevel.Off,
  nodeVersionSource: 'engines',
  outdatedPrStrategy: OutdatedPullRequestStrategy.Replace,
  prBodyGithubHost: 'github.com'
}
const outdatedPackage: OutdatedPackage = {
  name: 'production-package',
  currentVersion: parseSemVer('^1.0.0'),
  newVersion: parseSemVer('^2.0.0'),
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
  optionalDependencies: { 'optional-package': '1.0.1' }
}))
await writeFile(path.join(project, 'package-lock.json'), '{}')
await writeFile(path.join(project, '.npmrc'), 'min-release-age=7\n')
process.chdir(project)

const { run, runNcu } = await mockNpmCheckUpdates()
const { applyUpdate } = await import('./applyUpdate.js')
const { checkForUpdates } = await import('./checkForUpdates.js')

await describe('checking and applying dependency updates', async () => {
  beforeEach(() => { run.mock.resetCalls() })

  await it('maps update candidates to their dependency types and pull request metadata', async () => {
    run.mock.mockImplementation(async () => ({
      'production-package': '^2.0.0',
      'development-package': '1.1.0',
      'peer-package': '1.0.1-beta.2',
      'optional-package': '1.0.0'
    }))

    const result = await checkForUpdates(options)

    const [call] = run.mock.calls
    assert.ok(call)
    const { reject, ...settings } = call.arguments[0] ?? {}
    assert.equal(run.mock.callCount(), 1)
    assert.deepEqual(settings, { jsonUpgraded: true, dep: 'prod,dev,peer,optional', deprecated: false })
    assert.ok(typeof reject === 'function')
    assert.equal(reject('ignored-package', []), true)
    assert.equal(reject('production-package', []), false)
    assert.deepEqual(result, [
      outdatedPackage,
      {
        name: 'development-package',
        currentVersion: parseSemVer('1.0.0'),
        newVersion: parseSemVer('1.1.0'),
        level: SemVerLevel.Minor,
        dependencyType: DependencyType.DevDependencies
      },
      {
        name: 'peer-package',
        currentVersion: parseSemVer('1.0.0'),
        newVersion: parseSemVer('1.0.1-beta.2'),
        level: SemVerLevel.Patch,
        dependencyType: DependencyType.PeerDependencies
      },
      {
        name: 'optional-package',
        currentVersion: parseSemVer('1.0.1'),
        newVersion: parseSemVer('1.0.0'),
        level: SemVerLevel.Patch,
        dependencyType: DependencyType.OptionalDependencies
      }
    ])
    assert.deepEqual(createPullRequestMetadata(result).packages, [
      { name: 'production-package', currentVersion: '1.0.0', newVersion: '2.0.0', level: 'major' },
      { name: 'development-package', currentVersion: '1.0.0', newVersion: '1.1.0', level: 'minor' },
      { name: 'peer-package', currentVersion: '1.0.0', newVersion: '1.0.1', level: 'patch' },
      { name: 'optional-package', currentVersion: '1.0.1', newVersion: '1.0.0', level: 'patch' }
    ])
  })

  await it('asks for a manifest update of only the selected package', async () => {
    run.mock.mockImplementation(async () => ({ [outdatedPackage.name]: '^2.0.0' }))

    assert.deepEqual(await applyUpdate(outdatedPackage, options.dependencyTypes), [outdatedPackage])
    assert.deepEqual(run.mock.calls.map(call => call.arguments), [[{
      jsonUpgraded: true,
      dep: 'prod,dev,peer,optional',
      filter: outdatedPackage.name,
      upgrade: true,
      deprecated: false
    }]])
  })

  await it('returns an empty list when there are no upgrades', async () => {
    run.mock.mockImplementation(async () => ({}))

    assert.deepEqual(await checkForUpdates(options), [])
  })

  await it('rejects output that is not a dependency-version map', async () => {
    run.mock.mockImplementation(() => Promise.resolve())

    await assert.rejects(checkForUpdates(options), /npm-check-updates has outputted unexpected result/)
  })

  await it('rejects a package absent from the manifest', async () => {
    run.mock.mockImplementation(async () => ({ 'missing-package': '2.0.0' }))

    await assert.rejects(checkForUpdates(options), /Failed to running npm-check-updates.*missing-package/)
  })

  await it('rejects a result that normalizes to the current version', async () => {
    run.mock.mockImplementation(async () => ({ [outdatedPackage.name]: '~1.0.0-rc.1' }))

    await assert.rejects(checkForUpdates(options), /Failed to running npm-check-updates.*production-package/)
  })

  await it('updates bundled packages through dependencies and preserves npm bundling settings', async (context) => {
    const registry = 'http://registry.test'
    const manifestPath = path.join(project, 'package.json')
    const originalManifest = await readFile(manifestPath)
    context.after(async () => {
      nock.cleanAll()
      nock.enableNetConnect()
      await writeFile(manifestPath, originalManifest)
    })
    nock.disableNetConnect()
    nock(registry).persist().get('/production-package/latest').reply(200, { version: '2.0.0' })
    run.mock.mockImplementation(async (runOptions) => await runNcu({ ...runOptions, registry, retry: 0, cooldown: 0 }))

    for (const field of ['bundleDependencies', 'bundledDependencies']) {
      for (const value of [['production-package'], true, false]) {
        const manifest = {
          name: 'test-project',
          version: '1.0.0',
          dependencies: { 'production-package': '^1.0.0' },
          [field]: value
        }
        await writeFile(manifestPath, JSON.stringify(manifest))
        assert.deepEqual(await checkForUpdates(options), [outdatedPackage])
        assert.deepEqual(await applyUpdate(outdatedPackage, options.dependencyTypes), [outdatedPackage])
        assert.deepEqual(JSON.parse(await readFile(manifestPath, 'utf8')), {
          ...manifest,
          dependencies: { 'production-package': '^2.0.0' }
        })
      }
    }
  })

  await it('uses only the selected peer range when a development dependency has a lower version', async (context) => {
    const registry = 'http://registry.test'
    const manifestPath = path.join(project, 'package.json')
    const originalManifest = await readFile(manifestPath, 'utf8')
    const manifest = await readPackageJson(manifestPath)
    const devDependencies = { ...manifest.devDependencies, 'peer-package': '0.9.0' }
    await writeFile(manifestPath, JSON.stringify({ ...manifest, devDependencies }))
    context.after(async () => {
      nock.cleanAll()
      nock.enableNetConnect()
      await writeFile(manifestPath, originalManifest)
    })
    nock.disableNetConnect()
    nock(registry).persist().get('/peer-package/latest').reply(200, { version: '1.1.0' })
    run.mock.mockImplementation(async (runOptions) => await runNcu({ ...runOptions, registry, retry: 0, cooldown: 0 }))

    const peerOptions = { ...options, dependencyTypes: [DependencyType.PeerDependencies] }
    const candidates = await checkForUpdates(peerOptions)
    const candidate: OutdatedPackage = {
      name: 'peer-package',
      currentVersion: parseSemVer('1.0.0'),
      newVersion: parseSemVer('1.1.0'),
      level: SemVerLevel.Minor,
      dependencyType: DependencyType.PeerDependencies
    }
    assert.deepEqual(candidates, [candidate])

    assert.deepEqual(await applyUpdate(candidate, peerOptions.dependencyTypes), [candidate])
    const updated = await readPackageJson(manifestPath)
    assert.deepEqual(updated.devDependencies, devDependencies)
    assert.deepEqual(updated.peerDependencies, { 'peer-package': '1.1.0' })
  })

  await it('updates the peer range when the same development dependency is already current', async (context) => {
    const registry = 'http://registry.test'
    const manifestPath = path.join(project, 'package.json')
    const originalManifest = await readFile(manifestPath, 'utf8')
    await writeFile(manifestPath, JSON.stringify({
      name: 'test-project',
      version: '1.0.0',
      devDependencies: { eslint: '8.26.0' },
      peerDependencies: { eslint: '^8.23.1' }
    }))
    context.after(async () => {
      nock.cleanAll()
      nock.enableNetConnect()
      await writeFile(manifestPath, originalManifest)
    })
    nock.disableNetConnect()
    nock(registry).persist().get('/eslint/latest').reply(200, { version: '8.26.0' })
    run.mock.mockImplementation(async (runOptions) => await runNcu({ ...runOptions, registry, retry: 0, cooldown: 0 }))

    const expectedCandidate: OutdatedPackage = {
      name: 'eslint',
      currentVersion: parseSemVer('8.23.1'),
      newVersion: parseSemVer('8.26.0'),
      level: SemVerLevel.Minor,
      dependencyType: DependencyType.PeerDependencies
    }
    assert.deepEqual(await checkForUpdates(options), [expectedCandidate])

    assert.deepEqual(await applyUpdate(expectedCandidate, options.dependencyTypes), [expectedCandidate])
    const updated = await readPackageJson(manifestPath)
    assert.deepEqual(updated.devDependencies, { eslint: '8.26.0' })
    assert.deepEqual(updated.peerDependencies, { eslint: '^8.26.0' })
  })

  await it('checks and updates the selected sections and keeps candidates without range minima', async (context) => {
    const registry = 'http://registry.test'
    const manifestPath = path.join(project, 'package.json')
    const originalManifest = await readFile(manifestPath, 'utf8')
    await writeFile(manifestPath, JSON.stringify({
      name: 'test-project',
      version: '1.0.0',
      dependencies: {
        'local-package': 'file:../local-package',
        'empty-range-package': '>2.0.0 <1.0.0'
      },
      devDependencies: { 'local-package': '^1.0.0' },
      optionalDependencies: { 'optional-package': '1.0.0' },
      peerDependencies: { 'optional-package': '^1.0.0' }
    }))
    context.after(async () => {
      nock.cleanAll()
      nock.enableNetConnect()
      await writeFile(manifestPath, originalManifest)
    })
    nock.disableNetConnect()
    for (const name of ['local-package', 'empty-range-package', 'optional-package']) {
      nock(registry).persist().get(`/${name}/latest`).reply(200, { version: '3.0.0' })
    }
    run.mock.mockImplementation(async (runOptions) => await runNcu({ ...runOptions, registry, retry: 0, cooldown: 0 }))

    const dependencyTypes = [DependencyType.Dependencies, DependencyType.DevDependencies, DependencyType.OptionalDependencies]
    const candidates = await checkForUpdates({ ...options, dependencyTypes })
    assert.deepEqual(candidates, [
      {
        name: 'local-package',
        currentVersion: parseSemVer('1.0.0'),
        newVersion: parseSemVer('3.0.0'),
        level: SemVerLevel.Major,
        dependencyType: DependencyType.DevDependencies
      },
      {
        name: 'empty-range-package',
        currentVersion: parseSemVer('2.0.0'),
        newVersion: parseSemVer('3.0.0'),
        level: SemVerLevel.Major,
        dependencyType: DependencyType.Dependencies
      },
      {
        name: 'optional-package',
        currentVersion: parseSemVer('1.0.0'),
        newVersion: parseSemVer('3.0.0'),
        level: SemVerLevel.Major,
        dependencyType: DependencyType.OptionalDependencies
      }
    ])
    const optional = candidates.find(candidate => candidate.name === 'optional-package')
    assert.ok(optional !== undefined)
    assert.deepEqual(await applyUpdate(optional, dependencyTypes), [optional])
    const updated = await readPackageJson(manifestPath)
    assert.deepEqual(updated.optionalDependencies, { 'optional-package': '3.0.0' })
    assert.deepEqual(updated.peerDependencies, { 'optional-package': '^1.0.0' })
  })

  await it('continues to exclude deprecated releases and preserves the packageManager field', async (context) => {
    const registry = 'http://registry.test'
    const manifestPath = path.join(project, 'package.json')
    const originalManifest = await readFile(manifestPath, 'utf8')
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
    nock(registry).persist().get('/npm/latest').reply(200, { version: '11.0.0', deprecated: 'Deprecated release' })
    nock(registry).persist().get('/npm').reply(200, {
      'dist-tags': { latest: '11.0.0' },
      versions: {
        '10.0.0': { version: '10.0.0' },
        '11.0.0': { version: '11.0.0', deprecated: 'Deprecated release' }
      }
    })
    run.mock.mockImplementation(async (runOptions) => await runNcu({ ...runOptions, registry, retry: 0, cooldown: 0 }))

    const candidates = await checkForUpdates(options)
    assert.deepEqual(candidates.map(({ name, newVersion }) => [name, newVersion.version]), [['npm', '10.0.0']])
    const [candidate] = candidates
    assert.ok(candidate !== undefined)

    assert.deepEqual(await applyUpdate(candidate, options.dependencyTypes), [candidate])
    assert.deepEqual(JSON.parse(await readFile(manifestPath, 'utf8')), {
      ...manifest,
      devDependencies: { npm: '10.0.0' }
    })
  })

  await it('applies the npm release age to both checks and manifest upgrades', async (context) => {
    const registry = 'http://registry.test'
    const manifestPath = path.join(project, 'package.json')
    const originalManifest = await readFile(manifestPath, 'utf8')
    const manifest = {
      name: 'test-project',
      version: '1.0.0',
      dependencies: {
        'recent-package': '1.0.0',
        'blocked-package': '1.0.0',
        'mature-package': '1.0.0'
      }
    }
    await writeFile(manifestPath, JSON.stringify(manifest, undefined, 2))
    context.after(async () => {
      nock.cleanAll()
      nock.enableNetConnect()
      await writeFile(manifestPath, originalManifest)
    })
    nock.disableNetConnect()
    const day = 24 * 60 * 60 * 1000
    const now = Date.now()
    const scope = nock(registry).persist()
    const releases = [
      { name: 'recent-package', patchDays: 15, minorDays: 1 },
      { name: 'blocked-package', patchDays: 3, minorDays: 1 },
      { name: 'mature-package', patchDays: 15, minorDays: 8 }
    ]
    for (const { name, patchDays, minorDays } of releases) {
      scope.get(`/${name}`).reply(200, {
        'dist-tags': { latest: '1.1.0' },
        versions: {
          '1.0.0': { version: '1.0.0' },
          '1.0.1': { version: '1.0.1' },
          '1.1.0': { version: '1.1.0' }
        },
        time: {
          '1.0.0': new Date(now - 30 * day).toISOString(),
          '1.0.1': new Date(now - patchDays * day).toISOString(),
          '1.1.0': new Date(now - minorDays * day).toISOString()
        }
      })
    }
    run.mock.mockImplementation(async (runOptions) => await runNcu({ ...runOptions, registry, retry: 0 }))

    const updates = await checkForUpdates(options)
    assert.deepEqual(updates.map(({ name, newVersion }) => [name, newVersion.version]), [
      ['recent-package', '1.0.1'],
      ['mature-package', '1.1.0']
    ])
    const latest = updates.find(update => update.name === 'mature-package')
    assert.ok(latest !== undefined)
    assert.deepEqual(await applyUpdate({ ...latest, name: 'blocked-package' }, options.dependencyTypes), [])
    for (const update of updates) {
      assert.deepEqual(await applyUpdate(update, options.dependencyTypes), [update])
    }
    assert.deepEqual(JSON.parse(await readFile(manifestPath, 'utf8')), {
      ...manifest,
      dependencies: {
        ...manifest.dependencies,
        'recent-package': '1.0.1',
        'mature-package': '1.1.0'
      }
    })
  })
})
