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
import { SemVer } from '../semver/SemVer.js'
import { SemVerLevel } from '../semver/SemVerLevel.js'

const outdatedPackage: OutdatedPackage = {
  name: 'production-package',
  currentVersion: SemVer.of('1.0.0'),
  newVersion: SemVer.of('2.0.0'),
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

// Replace the CommonJS export before loading the class that imports it.
const require = createRequire(import.meta.url)
const ncu = require('npm-check-updates') as typeof import('npm-check-updates')
const runNcu = ncu.run
const run = mock.method(ncu, 'run', async () => { throw new Error('unexpected call to npm-check-updates') })
const { NpmCheckUpdates } = await import('./NpmCheckUpdates.js')

await describe('NpmCheckUpdates package rules', async () => {
  beforeEach(() => { run.mock.resetCalls() })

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
})
