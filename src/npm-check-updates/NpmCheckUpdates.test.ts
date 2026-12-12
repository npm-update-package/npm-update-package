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
import { createPullRequestMetadata } from '../github/pull-request/metadata/createPullRequestMetadata.js'
import { LogLevel } from '../logger/LogLevel.js'
import type { Options } from '../options/Options.js'
import { OutdatedPullRequestStrategy } from '../outdated-package-processor/OutdatedPullRequestStrategy.js'
import { DependencyType } from '../package-json/DependencyType.js'
import { readPackageJson } from '../package-json/readPackageJson.js'
import { SemVer } from '../semver/SemVer.js'
import { SemVerLevel } from '../semver/SemVerLevel.js'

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
  optionalDependencies: { 'optional-package': '1.0.1' }
}))
await writeFile(path.join(project, 'package-lock.json'), '{}')
await writeFile(path.join(project, '.npmrc'), 'min-release-age=7\n')
process.chdir(project)

// Load the project config before Node captures the mocked CommonJS export as an ESM named import.
const require = createRequire(import.meta.url)
const ncu = require('npm-check-updates') as typeof import('npm-check-updates')
const runNcu = ncu.run
const run = mock.method(ncu, 'run', async () => { throw new Error('unexpected call to npm-check-updates') })
const { NpmCheckUpdates } = await import('./NpmCheckUpdates.js')

await describe('NpmCheckUpdates', async () => {
  const checker = new NpmCheckUpdates(options)
  beforeEach(() => { run.mock.resetCalls() })

  await it('maps update candidates to their dependency types and pull request metadata', async () => {
    run.mock.mockImplementation(async () => ({
      'production-package': '^2.0.0',
      'development-package': '1.1.0',
      'peer-package': '1.0.1-beta.2',
      'bundled-package': '1.0.1',
      'optional-package': '1.0.0'
    }))

    const result = await checker.check()

    assert.deepEqual(run.mock.calls.map(call => call.arguments), [[{
      jsonUpgraded: true,
      dep: 'prod,dev,peer,bundledDependencies,optional',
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
        newVersion: SemVer.of('1.0.1-beta.2'),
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
        currentVersion: SemVer.of('1.0.1'),
        newVersion: SemVer.of('1.0.0'),
        level: SemVerLevel.Patch,
        dependencyType: DependencyType.OptionalDependencies
      }
    ])
    assert.deepEqual(createPullRequestMetadata(result).packages, [
      { name: 'production-package', currentVersion: '1.0.0', newVersion: '2.0.0', level: 'major' },
      { name: 'development-package', currentVersion: '1.0.0', newVersion: '1.1.0', level: 'minor' },
      { name: 'peer-package', currentVersion: '1.0.0', newVersion: '1.0.1', level: 'patch' },
      { name: 'bundled-package', currentVersion: '1.0.0', newVersion: '1.0.1', level: 'patch' },
      { name: 'optional-package', currentVersion: '1.0.1', newVersion: '1.0.0', level: 'patch' }
    ])
  })

  await it('asks for a manifest update of only the selected package', async () => {
    run.mock.mockImplementation(async () => ({ [outdatedPackage.name]: '^2.0.0' }))

    assert.deepEqual(await checker.update(outdatedPackage), [outdatedPackage])
    assert.deepEqual(run.mock.calls.map(call => call.arguments), [[{
      jsonUpgraded: true,
      dep: 'prod,dev,peer,bundledDependencies,optional',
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

  await it('rejects a result that normalizes to the current version', async () => {
    run.mock.mockImplementation(async () => ({ [outdatedPackage.name]: '~1.0.0-rc.1' }))

    await assert.rejects(checker.check(), /Failed to running npm-check-updates.*production-package/)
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
    nock(registry).persist().get('/peer-package').reply(200, {
      'dist-tags': { latest: '1.1.0' },
      versions: { '1.1.0': { version: '1.1.0' } }
    })
    run.mock.mockImplementation(async (runOptions) => await runNcu({ ...runOptions, registry, retry: 0, cooldown: 0 }))

    const peerChecker = new NpmCheckUpdates({ ...options, dependencyTypes: [DependencyType.PeerDependencies] })
    const candidates = await peerChecker.check()
    const candidate: OutdatedPackage = {
      name: 'peer-package',
      currentVersion: SemVer.of('1.0.0'),
      newVersion: SemVer.of('1.1.0'),
      level: SemVerLevel.Minor,
      dependencyType: DependencyType.PeerDependencies
    }
    assert.deepEqual(candidates, [candidate])

    assert.deepEqual(await peerChecker.update(candidate), [candidate])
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
    nock(registry).persist().get('/eslint').reply(200, {
      'dist-tags': { latest: '8.26.0' },
      versions: { '8.26.0': { version: '8.26.0' } }
    })
    run.mock.mockImplementation(async (runOptions) => await runNcu({ ...runOptions, registry, retry: 0, cooldown: 0 }))

    const expectedCandidate: OutdatedPackage = {
      name: 'eslint',
      currentVersion: SemVer.of('8.23.1'),
      newVersion: SemVer.of('8.26.0'),
      level: SemVerLevel.Minor,
      dependencyType: DependencyType.PeerDependencies
    }
    assert.deepEqual(await checker.check(), [expectedCandidate])

    assert.deepEqual(await checker.update(expectedCandidate), [expectedCandidate])
    const updated = await readPackageJson(manifestPath)
    assert.deepEqual(updated.devDependencies, { eslint: '8.26.0' })
    assert.deepEqual(updated.peerDependencies, { eslint: '^8.26.0' })
  })

  await it('uses npm-check-updates defaults for an empty dependency selection and keeps candidates without range minima', async (context) => {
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
      devDependencies: { 'local-package': '^1.0.0' }
    }))
    context.after(async () => {
      nock.cleanAll()
      nock.enableNetConnect()
      await writeFile(manifestPath, originalManifest)
    })
    nock.disableNetConnect()
    const packument = {
      'dist-tags': { latest: '3.0.0' },
      versions: { '3.0.0': { version: '3.0.0' } }
    }
    nock(registry).get('/local-package').reply(200, packument)
    nock(registry).get('/empty-range-package').reply(200, packument)
    run.mock.mockImplementation(async (runOptions) => await runNcu({ ...runOptions, registry, retry: 0, cooldown: 0 }))

    const defaultChecker = new NpmCheckUpdates({ ...options, dependencyTypes: [] })
    assert.deepEqual(await defaultChecker.check(), [
      {
        name: 'local-package',
        currentVersion: SemVer.of('1.0.0'),
        newVersion: SemVer.of('3.0.0'),
        level: SemVerLevel.Major,
        dependencyType: DependencyType.DevDependencies
      },
      {
        name: 'empty-range-package',
        currentVersion: SemVer.of('2.0.0'),
        newVersion: SemVer.of('3.0.0'),
        level: SemVerLevel.Major,
        dependencyType: DependencyType.Dependencies
      }
    ])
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
    nock(registry).persist().get('/npm').reply(200, {
      'dist-tags': { latest: '11.0.0' },
      versions: {
        '10.0.0': { version: '10.0.0' },
        '11.0.0': { version: '11.0.0', deprecated: 'Deprecated release' }
      }
    })
    run.mock.mockImplementation(async (runOptions) => await runNcu({ ...runOptions, registry, retry: 0, cooldown: 0 }))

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

  await it('chooses the latest eligible version across matching rules and applies that exact update', async (context) => {
    const registry = 'http://registry.test'
    const manifestPath = path.join(project, 'package.json')
    const originalManifest = await readFile(manifestPath, 'utf8')
    const manifest = {
      name: 'test-project',
      version: '1.0.0',
      dependencies: {
        'ruled-package': '^1.0.0',
        'up-to-date-package': '3.0.0',
        'ignored-package': '1.0.0',
        'unruled-package': '~1.0.0'
      }
    }
    await writeFile(manifestPath, JSON.stringify(manifest, undefined, 2))
    context.after(async () => {
      nock.cleanAll()
      nock.enableNetConnect()
      await writeFile(manifestPath, originalManifest)
    })
    nock.disableNetConnect()
    nock(registry).get('/unruled-package').reply(200, {
      'dist-tags': { latest: '1.1.0' },
      versions: { '1.1.0': { version: '1.1.0' } }
    })
    run.mock.mockImplementation(async runOptions => await runNcu({
      ...runOptions,
      registry: runOptions?.registry ?? registry,
      retry: 0,
      cooldown: 0
    }))
    const terminal = {
      async run (...args: string[]): Promise<string> {
        if (args[1] === 'config') {
          return '7'
        }
        if (args[1] === 'info') {
          if (args[2] === 'up-to-date-package') {
            return JSON.stringify(['2.0.0'])
          }
          assert.equal(args[2], 'ruled-package')
          return JSON.stringify(['1.1.0', '1.2.0', '1.3.0', '1.4.0', '1.5.0-beta.1', '1.6.0', '2.0.0'])
        }
        if (args.at(-1) === 'time') {
          assert.equal(args.at(-2), 'ruled-package')
          const oldRelease = new Date(Date.now() - 14 * 86400000).toISOString()
          return JSON.stringify({
            '1.2.0': oldRelease,
            '1.3.0': new Date().toISOString(),
            '1.4.0': oldRelease
          })
        }
        const spec = args.at(-4)
        if (spec === 'ruled-package@1.4.0') {
          return JSON.stringify({ version: '1.4.0', deprecated: 'Deprecated release' })
        }
        assert.equal(spec, 'ruled-package@1.2.0')
        return JSON.stringify({ version: '1.2.0' })
      }
    }
    const configured = new NpmCheckUpdates({
      ...options,
      packageRules: [
        { matchPackageNames: ['ruled-package', 'ignored-package', 'up-to-date-package'], allowedVersions: '<3' },
        { matchPackageNames: ['ruled-package'], allowedVersions: '>=1.2.0 <1.6.0' }
      ]
    }, terminal)

    const candidates = await configured.check()
    assert.deepEqual(candidates.map(({ name, newVersion }) => [name, newVersion.version]), [
      ['unruled-package', '1.1.0'],
      ['ruled-package', '1.2.0']
    ])
    const candidate = candidates.find(({ name }) => name === 'ruled-package')
    assert.ok(candidate !== undefined)
    assert.deepEqual(await configured.update(candidate), [candidate])
    assert.deepEqual(await readPackageJson(manifestPath), {
      ...manifest,
      dependencies: { ...manifest.dependencies, 'ruled-package': '^1.2.0' }
    })
  })

  await it('skips package rules for names without an updatable SemVer declaration', async (context) => {
    const manifestPath = path.join(project, 'package.json')
    const originalManifest = await readFile(manifestPath, 'utf8')
    context.after(async () => { await writeFile(manifestPath, originalManifest) })
    await writeFile(manifestPath, JSON.stringify({
      name: 'test-project',
      version: '1.0.0',
      dependencies: { 'local-package': 'file:../local-package' }
    }))
    run.mock.mockImplementation(async () => ({}))
    const configured = new NpmCheckUpdates({
      ...options,
      packageRules: [{ matchPackageNames: ['absent-package', 'local-package'], allowedVersions: '1.2.3' }]
    }, {
      run: () => Promise.reject(new Error('An absent or local package cannot be resolved from npm'))
    })

    assert.deepEqual(await configured.check(), [])
  })

  await it('avoids rewriting a higher declaration in another dependency section', async (context) => {
    const manifestPath = path.join(project, 'package.json')
    const originalManifest = await readFile(manifestPath, 'utf8')
    context.after(async () => { await writeFile(manifestPath, originalManifest) })
    await writeFile(manifestPath, JSON.stringify({
      name: 'test-project',
      version: '1.0.0',
      dependencies: { [outdatedPackage.name]: '^1.0.0' },
      devDependencies: { [outdatedPackage.name]: 'file:../local-package' },
      peerDependencies: { [outdatedPackage.name]: '^9.0.0' }
    }))
    const configured = new NpmCheckUpdates({
      ...options,
      packageRules: [{ matchPackageNames: [outdatedPackage.name], allowedVersions: '^2' }]
    })

    assert.deepEqual(await configured.update(outdatedPackage), [])
    assert.equal(run.mock.callCount(), 0)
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
    for (const [name, daysAgo] of [['recent-package', 1], ['mature-package', 8]] as const) {
      scope.get(`/${name}`).reply(200, {
        'dist-tags': { latest: '1.1.0' },
        versions: {
          '1.0.0': { version: '1.0.0' },
          '1.0.1': { version: '1.0.1' },
          '1.1.0': { version: '1.1.0' }
        },
        time: {
          '1.0.0': new Date(now - 30 * day).toISOString(),
          '1.0.1': new Date(now - 15 * day).toISOString(),
          '1.1.0': new Date(now - daysAgo * day).toISOString()
        }
      })
    }
    run.mock.mockImplementation(async (runOptions) => await runNcu({ ...runOptions, registry, retry: 0 }))

    const updates = await checker.check()
    assert.deepEqual(updates.map(({ name, newVersion }) => [name, newVersion.version]), [
      ['mature-package', '1.1.0']
    ])
    const [update] = updates
    assert.ok(update !== undefined)
    assert.deepEqual(await checker.update({ ...update, name: 'recent-package' }), [])
    assert.deepEqual(await checker.update(update), [update])
    assert.deepEqual(JSON.parse(await readFile(manifestPath, 'utf8')), {
      ...manifest,
      dependencies: {
        ...manifest.dependencies,
        'mature-package': '1.1.0'
      }
    })
  })
})
