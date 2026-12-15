import { ExecaError } from 'execa'
import assert from 'node:assert/strict'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import path from 'node:path'
import process from 'node:process'
import { after, beforeEach, describe, it, mock } from 'node:test'
import nock from 'nock'
import type { OutdatedPackage } from '../core/OutdatedPackage.js'
import { cliOptions } from '../options/cliOptions.js'
import { createOptions } from '../options/createOptions.js'
import { DependencyType } from '../package-json/DependencyType.js'
import { readPackageJson } from '../package-json/readPackageJson.js'
import { parseSemVer } from '../semver/parseSemVer.js'
import { SemVerLevel } from '../semver/SemVerLevel.js'
import type { runCommand } from '../terminal/runCommand.js'

import { compilePackageVersionRules } from './compilePackageVersionRules.js'
import { findPackageVersionRule } from './findPackageVersionRule.js'

const outdatedPackage: OutdatedPackage = {
  name: 'production-package',
  currentVersion: parseSemVer('1.0.0'),
  newVersion: parseSemVer('2.0.0'),
  level: SemVerLevel.Major,
  dependencyType: DependencyType.Dependencies
}

const originalDirectory = process.cwd()
const project = await mkdtemp(path.join(tmpdir(), 'npm-update-package-rules-tests-'))
after(async () => {
  process.chdir(originalDirectory)
  await rm(project, { recursive: true, force: true })
})
await writeFile(path.join(project, 'package.json'), JSON.stringify({ name: 'test-project', version: '1.0.0' }))
await writeFile(path.join(project, 'package-lock.json'), '{}')
process.chdir(project)
const options = await createOptions(cliOptions, [
  'node', 'npm-update-package', '--github-token', 'TEST_TOKEN',
  '--ignore-packages', 'ignored-package', '--log-level', 'off'
], project)

// Replace the CommonJS export before loading the update functions.
const require = createRequire(import.meta.url)
const ncu = require('npm-check-updates') as typeof import('npm-check-updates')
const runNcu = ncu.run
const run = mock.method(ncu, 'run', async () => { throw new Error('unexpected call to npm-check-updates') })
const runCommandMock = mock.fn<typeof runCommand>()
mock.module('execa', {
  namedExports: {
    ExecaError,
    execa: async (command: string, args: string[]) => ({ stdout: await runCommandMock(command, ...args) })
  }
})
const { applyUpdate } = await import('./applyUpdate.js')
const { checkForUpdates } = await import('./checkForUpdates.js')

await describe('checking and applying package rules', async () => {
  beforeEach(() => {
    run.mock.resetCalls()
    runCommandMock.mock.mockImplementation(async () => { throw new Error('unexpected npm command') })
  })

  await it('applies the last matching rule and writes the exact eligible version', async (context) => {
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
    runCommandMock.mock.mockImplementation(async (...args: string[]) => {
      if (args[1] === 'config') {
        return '7'
      }
      if (args[1] === 'info') {
        if (args[2] === 'up-to-date-package') {
          return JSON.stringify(['2.0.0'])
        }
        assert.equal(args[2], 'ruled-package')
        return JSON.stringify(['1.1.0', '1.2.0', '1.3.0', '1.4.0', '1.5.0-beta.1', '1.6.0', '2.0.0', 'invalid'])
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
    })
    const rules = compilePackageVersionRules([
      { matchPackageNames: ['RULED-*', 'ignored-package', 'up-to-date-package'], allowedVersions: '<1.2.0' },
      { matchPackageNames: ['/^ruled-package$/'], allowedVersions: '/^1[.][2345][.]/' }
    ])

    const candidates = await checkForUpdates({ ...options, ignorePackages: ['ignored-*'] }, rules)
    assert.deepEqual(candidates.map(({ name, newVersion }) => [name, newVersion.version]), [
      ['unruled-package', '1.1.0'],
      ['ruled-package', '1.2.0']
    ])
    const candidate = candidates.find(({ name }) => name === 'ruled-package')
    assert.ok(candidate !== undefined)
    assert.deepEqual(await applyUpdate(candidate, options.dependencyTypes, findPackageVersionRule(rules, candidate.name)), [candidate])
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
      dependencies: { 'local-package': 'file:../local-package', '@private/example': '^1.0.0' }
    }))
    run.mock.mockImplementation(async () => ({}))
    const rules = compilePackageVersionRules([{ matchPackageNames: ['absent-package', 'local-package', '@private/*'], allowedVersions: '1.2.3' }])

    assert.deepEqual(await checkForUpdates({ ...options, ignorePackages: ['@private_*'] }, rules), [])
  })

  await it('does not replace a newer lockfile resolution with a lower allowed version', async (context) => {
    const manifestPath = path.join(project, 'package.json')
    const lockfilePath = path.join(project, 'package-lock.json')
    const originalManifest = await readFile(manifestPath, 'utf8')
    const originalLockfile = await readFile(lockfilePath, 'utf8')
    context.after(async () => {
      await writeFile(manifestPath, originalManifest)
      await writeFile(lockfilePath, originalLockfile)
    })
    const manifest = JSON.stringify({
      name: 'test-project',
      version: '1.0.0',
      dependencies: { [outdatedPackage.name]: '^1.0.0' }
    })
    const lockfile = JSON.stringify({
      lockfileVersion: 3,
      packages: { [`node_modules/${outdatedPackage.name}`]: { version: '3.0.0' } }
    })
    await writeFile(manifestPath, manifest)
    await writeFile(lockfilePath, lockfile)
    run.mock.mockImplementation(async () => ({}))
    const rules = compilePackageVersionRules([{ matchPackageNames: [outdatedPackage.name], allowedVersions: '2.0.0' }])
    runCommandMock.mock.mockImplementation(async (_command: string, operation: string) => {
      switch (operation) {
        case 'config':
          return 'undefined'
        case 'info':
          return '["1.0.0","2.0.0","3.0.0"]'
        default:
          return '{"version":"2.0.0"}'
      }
    })

    assert.deepEqual(await checkForUpdates({ dependencyTypes: options.dependencyTypes }, rules), [])
    assert.deepEqual(await applyUpdate(outdatedPackage, options.dependencyTypes, findPackageVersionRule(rules, outdatedPackage.name)), [])
    assert.equal(run.mock.callCount(), 1)
    assert.equal(await readFile(manifestPath, 'utf8'), manifest)
    assert.equal(await readFile(lockfilePath, 'utf8'), lockfile)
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
    const [rule] = compilePackageVersionRules([{ matchPackageNames: [outdatedPackage.name], allowedVersions: '^2' }])
    assert.ok(rule)

    assert.deepEqual(await applyUpdate(outdatedPackage, options.dependencyTypes, rule), [])
    assert.equal(run.mock.callCount(), 0)
  })
})
