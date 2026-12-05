import assert from 'node:assert/strict'
import {
  mkdtemp,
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
import type { OutdatedPackage } from '../core/OutdatedPackage.js'
import { LogLevel } from '../logger/LogLevel.js'
import type { Options } from '../options/Options.js'
import { OutdatedPullRequestStrategy } from '../outdated-package-processor/OutdatedPullRequestStrategy.js'
import { DependencyType } from '../package-json/DependencyType.js'
import { PackageManagerName } from '../package-manager/PackageManagerName.js'
import { SemVer } from '../semver/SemVer.js'
import { SemVerLevel } from '../semver/SemVerLevel.js'

// Mock the CommonJS export before Node captures it as an ESM named import.
const require = createRequire(import.meta.url)
const ncu = require('npm-check-updates') as typeof import('npm-check-updates')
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
  packageManager: PackageManagerName.Npm,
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
      packageManager: PackageManagerName.Npm,
      jsonUpgraded: true,
      dep: 'prod,dev,peer,bundle,optional',
      reject: ['ignored-package']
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
      packageManager: PackageManagerName.Npm,
      jsonUpgraded: true,
      filter: outdatedPackage.name,
      upgrade: true
    }]])
  })

  await it('uses npm by default and returns an empty list when there are no upgrades', async () => {
    run.mock.mockImplementation(async () => ({}))

    const defaultOptions = { ...options }
    delete defaultOptions.packageManager
    assert.deepEqual(await new NpmCheckUpdates(defaultOptions).check(), [])
    assert.equal(run.mock.calls[0]?.arguments[0]?.packageManager, PackageManagerName.Npm)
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
})
