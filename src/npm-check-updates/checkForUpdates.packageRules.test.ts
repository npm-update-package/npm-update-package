import { ExecaError } from 'execa'
import assert from 'node:assert/strict'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import process from 'node:process'
import { after, beforeEach, describe, it, mock } from 'node:test'
import nock from 'nock'
import { mockNpmCheckUpdates } from '../../test/mockNpmCheckUpdates.js'
import { groupOutdatedPackages } from '../core/groupOutdatedPackages.js'
import type { OutdatedPackage } from '../core/OutdatedPackage.js'
import { renderUpdateMessage } from '../core/renderUpdateMessage.js'
import { createPullRequestMetadata } from '../github/pull-request/metadata/createPullRequestMetadata.js'
import { cliOptions } from '../options/cliOptions.js'
import { compilePackageGroupRules } from '../options/compilePackageGroupRules.js'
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
  '--ignore-deps', 'ignored-package', '--log-level', 'off'
], project)

const { run, runNcu } = await mockNpmCheckUpdates()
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
    runCommandMock.mock.resetCalls()
    runCommandMock.mock.mockImplementation(async () => { throw new Error('unexpected npm command') })
  })

  await it('selects the newest common minor, respects pair overrides and preserves the other resolution for a patch-only update', async context => {
    const runtime = '@example/library'
    const types = '@types/example__library'
    const manifestPath = path.join(project, 'package.json')
    const lockfilePath = path.join(project, 'package-lock.json')
    const [manifest, lockfile] = await Promise.all([readFile(manifestPath), readFile(lockfilePath)])
    context.after(async () => {
      await Promise.all([writeFile(manifestPath, manifest), writeFile(lockfilePath, lockfile)])
    })
    await writeFile(manifestPath, JSON.stringify({
      name: 'test-project',
      version: '1.0.0',
      dependencies: { [runtime]: '^1.0.0' },
      devDependencies: { [types]: '^1.1.0' }
    }))
    await writeFile(lockfilePath, JSON.stringify({
      packages: {
        [`node_modules/${runtime}`]: { version: '1.1.3' },
        [`node_modules/${types}`]: { version: '1.1.0' }
      }
    }))
    const old = new Date(Date.now() - 14 * 86400000).toISOString()
    const recent = new Date().toISOString()
    let typeVersions = ['1.1.9', '1.2.1', '1.2.2', '1.2.3', '1.4.0']
    run.mock.mockImplementation(async runOptions => runOptions?.registryType === 'json' ? await runNcu(runOptions) : {})
    runCommandMock.mock.mockImplementation(async (_command, operation, ...args) => {
      if (operation === 'config') {
        return '7'
      }
      if (operation === 'info') {
        return JSON.stringify(args[0] === runtime ? ['1.1.2', '1.2.4', '1.2.5', '1.4.0', '1.5.0'] : typeVersions)
      }
      if (args.at(-1) === 'time') {
        return JSON.stringify(Object.fromEntries(
          ['1.1.2', '1.1.9', '1.2.1', '1.2.2', '1.2.3', '1.2.4', '1.2.5', '1.4.0', '1.5.0']
            .map(version => [version, version === '1.2.2' ? recent : old])
        ))
      }
      const version = args.at(-4)?.split('@').at(-1)
      return JSON.stringify({ version, ...(version === '1.2.5' && { deprecated: 'Deprecated version' }) })
    })
    const packageRules = [
      { matchPackageNames: [runtime], groupName: 'library updates' },
      { matchPackageNames: [types], allowedVersions: '<1.2.3' }
    ]
    const rules = compilePackageVersionRules(packageRules)
    const alignedOptions = {
      ...options,
      packageRules: [...packageRules, { matchPackageNames: [types], groupName: 'library updates' }]
    }
    const candidates = await checkForUpdates(alignedOptions, rules)
    assert.deepEqual(candidates.map(({ name, newVersion }) => [name, newVersion.version]), [
      [runtime, '1.2.4'], [types, '1.2.1']
    ])
    assert.deepEqual(groupOutdatedPackages(candidates, []), [{ name: 'library updates', packages: candidates }])

    const optedIn = await checkForUpdates({
      ...alignedOptions,
      alignTypes: false,
      packageRules: [
        { matchPackageNames: [runtime], alignTypes: false },
        { matchPackageNames: ['@types/*'], alignTypes: true },
        ...alignedOptions.packageRules
      ]
    }, rules)
    assert.deepEqual(optedIn, candidates)

    const independentRules = [
      ...packageRules,
      { matchPackageNames: [runtime], allowedVersions: '<1.5.0' }
    ]
    const independent = await checkForUpdates(
      { ...options, packageRules: independentRules }, compilePackageVersionRules(independentRules)
    )
    assert.deepEqual(independent.map(({ name, newVersion, typeAlignment }) => [name, newVersion.version, typeAlignment]), [
      [runtime, '1.4.0', undefined], [types, '1.2.1', undefined]
    ])
    assert.deepEqual(groupOutdatedPackages(independent, compilePackageGroupRules(independentRules)), [
      { name: 'library updates', packages: [independent[0]] }, independent[1]
    ])

    typeVersions = ['1.1.9', '1.4.0']
    const patches = await checkForUpdates(alignedOptions, rules)
    assert.deepEqual(patches.map(({ name, newVersion, typeAlignment }) => [name, newVersion.version, typeAlignment]), [
      [types, '1.1.9', { groupName: 'library updates', unchangedPackage: { name: runtime, version: '1.1.3' } }]
    ])
  })

  await it('keeps exact targets for wildcard declarations in rules and aligned pairs', async context => {
    const original = await readFile('package.json')
    context.after(async () => { await writeFile('package.json', original) })
    const manifest = {
      name: 'test-project',
      version: '1.0.0',
      dependencies: { example: '1.x', other: '6.3.x' },
      devDependencies: { '@types/example': '^1.0.0' }
    }
    await writeFile('package.json', JSON.stringify(manifest))
    run.mock.mockImplementation(async args => args?.registryType === 'json' ? await runNcu(args) : {})
    runCommandMock.mock.mockImplementation(async (_command, operation, ...args) => {
      if (operation === 'config') return 'undefined'
      if (operation === 'info') {
        if (args[0] === 'other') return '["6.8.0", "6.8.6"]'
        return args[0] === 'example' ? '["2.1.3"]' : '["2.1.5"]'
      }
      return JSON.stringify({ version: args.at(-4)?.split('@').at(-1) })
    })
    const rules = compilePackageVersionRules([{ matchPackageNames: ['other'], allowedVersions: '6.8.6' }])
    const candidates = await checkForUpdates(options, rules)
    assert.deepEqual(candidates.map(({ name, newVersion, typeAlignment }) =>
      [name, newVersion.version, typeAlignment?.groupName]), [
      ['other', '6.8.6', undefined],
      ['example', '2.1.3', 'example'],
      ['@types/example', '2.1.5', 'example']
    ])
    const [candidate] = candidates
    assert.ok(candidate)
    assert.equal(renderUpdateMessage(candidate), 'Update dependency other to v6.8.6')
    assert.equal(createPullRequestMetadata([candidate]).packages[0]?.newVersion, '6.8.6')
    assert.deepEqual(await applyUpdate(candidate, options.dependencyTypes, rules[0]), [candidate])
    const updated = await readPackageJson('package.json')
    assert.deepEqual(updated.dependencies, { example: '1.x', other: '6.8.x' })
  })

  await it('updates either side of a pair when the other wildcard already locks the selected version', async context => {
    const manifestPath = path.join(project, 'package.json')
    const lockfilePath = path.join(project, 'package-lock.json')
    const [manifest, lockfile] = await Promise.all([readFile(manifestPath), readFile(lockfilePath)])
    context.after(async () => {
      await Promise.all([writeFile(manifestPath, manifest), writeFile(lockfilePath, lockfile)])
    })
    run.mock.mockImplementation(async args => args?.registryType === 'json' ? await runNcu(args) : {})
    runCommandMock.mock.mockImplementation(async (_command, operation, ...args) => {
      if (operation === 'config') return 'undefined'
      if (operation === 'info') return args[0] === 'example' ? '["7.8.6"]' : '["7.8.2"]'
      return JSON.stringify({ version: args.at(-4)?.split('@').at(-1) })
    })

    const check = async (runtime: string, types: string, lockedRuntime: string, lockedTypes: string) => {
      await writeFile(manifestPath, JSON.stringify({
        name: 'test-project',
        version: '1.0.0',
        dependencies: { example: runtime },
        devDependencies: { '@types/example': types }
      }))
      await writeFile(lockfilePath, JSON.stringify({
        packages: {
          'node_modules/example': { version: lockedRuntime },
          'node_modules/@types/example': { version: lockedTypes }
        }
      }))
      const candidates = await checkForUpdates(options)
      return candidates.map(({ name, newVersion, typeAlignment }) => [name, newVersion.version, typeAlignment?.unchangedPackage])
    }

    for (const range of ['7.x', '7.8.x']) {
      assert.deepEqual(await check(range, '7.7.1', '7.8.6', '7.7.1'), [
        ['@types/example', '7.8.2', { name: 'example', version: '7.8.6' }]
      ])
    }
    assert.deepEqual(await check('7.7.1', '7.x', '7.7.1', '7.8.2'), [
      ['example', '7.8.6', { name: '@types/example', version: '7.8.2' }]
    ])
    assert.deepEqual(await check('7.x', '7.7.1', '7.8.5', '7.7.1'), [])
    assert.deepEqual(await check('7.x', '7.x', '7.8.6', '7.8.2'), [])
  })

  await it('checks packages independently when only the types are grouped or the groups differ', async context => {
    const manifestPath = path.join(project, 'package.json')
    const original = await readFile(manifestPath)
    context.after(async () => { await writeFile(manifestPath, original) })
    await writeFile(manifestPath, JSON.stringify({
      name: 'test-project',
      version: '1.0.0',
      dependencies: { express: '4.0.0' },
      devDependencies: { '@types/express': '4.0.0' }
    }))
    run.mock.mockImplementation(async () => ({ express: '5.0.0', '@types/express': '4.1.0' }))
    const typesRule = { matchPackageNames: ['@types/*'], groupName: 'types' }
    const serverRule = { matchPackageNames: ['express'], groupName: 'server', alignTypes: true }
    for (const packageRules of [[typesRule], [typesRule, serverRule]]) {
      const updates = await checkForUpdates({ ...options, packageRules })
      assert.deepEqual(updates.map(({ name, newVersion }) => [name, newVersion.version]), [
        ['express', '5.0.0'], ['@types/express', '4.1.0']
      ])
      assert.deepEqual(groupOutdatedPackages(updates, compilePackageGroupRules(packageRules)), [
        packageRules.includes(serverRule) ? { name: 'server', packages: [updates[0]] } : updates[0],
        { name: 'types', packages: [updates[1]] }
      ])
    }
    assert.equal(runCommandMock.mock.callCount(), 0)
  })

  await it('uses ordinary update detection when type alignment is disabled', async context => {
    const manifestPath = path.join(project, 'package.json')
    const original = await readFile(manifestPath)
    context.after(async () => { await writeFile(manifestPath, original) })
    await writeFile(manifestPath, JSON.stringify({
      name: 'test-project',
      version: '1.0.0',
      dependencies: { library: '1.0.0' },
      devDependencies: { '@types/library': '1.0.0' }
    }))
    run.mock.mockImplementation(async () => ({ library: '2.0.0', '@types/library': '1.1.0' }))

    const globallyDisabled = await checkForUpdates({ ...options, alignTypes: false })
    assert.deepEqual(globallyDisabled.map(({ name, newVersion }) => [name, newVersion.version]), [
      ['library', '2.0.0'], ['@types/library', '1.1.0']
    ])
    const packageRules = [
      { matchPackageNames: ['library'], alignTypes: true },
      { matchPackageNames: ['@types/library'], alignTypes: false },
      { matchPackageNames: ['library', '@types/library'], groupName: 'shared' }
    ]
    const updates = await checkForUpdates({ ...options, packageRules })
    assert.deepEqual(updates, globallyDisabled)
    assert.deepEqual(groupOutdatedPackages(updates, compilePackageGroupRules(packageRules)), [
      { name: 'shared', packages: updates }
    ])
    assert.equal(runCommandMock.mock.callCount(), 0)
  })

  await it('excludes disabled packages before lookup and allows explicit exceptions', async context => {
    const registry = 'http://registry.test'
    const file = path.join(project, 'package.json')
    const original = await readFile(file)
    context.after(async () => {
      nock.cleanAll()
      nock.enableNetConnect()
      await writeFile(file, original)
    })
    await writeFile(file, JSON.stringify({
      name: 'test-project',
      version: '1.0.0',
      dependencies: { foo: '1.0.0', bar: '1.0.0', blocked: '1.0.0' }
    }))
    nock.disableNetConnect()
    nock(registry).get('/foo/latest').reply(200, { version: '2.0.0' })
    run.mock.mockImplementation(async runOptions => await runNcu({ ...runOptions, registry, retry: 0, cooldown: 0 }))
    const packageRules = [
      { matchPackageNames: ['*'], enabled: false },
      { matchPackageNames: ['foo', 'blocked'], enabled: true }
    ]
    const candidates = await checkForUpdates({ ...options, packageRules, ignoreDeps: ['f*', 'blocked'] })
    assert.deepEqual(candidates.map(candidate => candidate.name), ['foo'])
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
    nock(registry).get('/unruled-package/latest').reply(200, { version: '1.1.0' })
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

    const packageRules = [
      { matchPackageNames: ['unruled-*', 'ignored-*'], enabled: false },
      { matchPackageNames: ['unruled-package', 'ignored-package'], enabled: true }
    ]
    const candidates = await checkForUpdates({ ...options, packageRules }, rules)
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

    const packageRules = [{ matchPackageNames: ['@private/*'], enabled: false }]
    assert.deepEqual(await checkForUpdates({ ...options, packageRules }, rules), [])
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

    assert.deepEqual(await checkForUpdates({ alignTypes: true, dependencyTypes: options.dependencyTypes }, rules), [])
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
