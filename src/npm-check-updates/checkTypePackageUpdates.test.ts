import { ExecaError } from 'execa'
import stubFalse from 'lodash/stubFalse.js'
import assert from 'node:assert/strict'
import { it, mock } from 'node:test'
import type { OutdatedPackage } from '../core/OutdatedPackage.js'
import { DependencyType } from '../package-json/DependencyType.js'
import type { getNpmVersions } from '../package-manager/npm/getNpmVersions.js'
import type { readNpmLockfile } from '../package-manager/npm/readNpmLockfile.js'
import { parseSemVer } from '../semver/parseSemVer.js'
import { SemVerLevel } from '../semver/SemVerLevel.js'
import type { findEligibleRelease } from './findEligibleRelease.js'
import type { runWithVersions } from './runWithVersions.js'

const runtime: OutdatedPackage = {
  name: 'example',
  currentVersion: parseSemVer('1.0.0'),
  newVersion: parseSemVer('1.2.4'),
  level: SemVerLevel.Minor,
  dependencyType: DependencyType.Dependencies
}
const types: OutdatedPackage = {
  ...runtime,
  name: '@types/example',
  newVersion: parseSemVer('1.2.1'),
  dependencyType: DependencyType.DevDependencies
}
const checkTargets = mock.fn<typeof runWithVersions>(async () => [runtime])
const getVersions = mock.fn<typeof getNpmVersions>(async name => name === runtime.name ? ['1.2.4', '2.0.0'] : ['1.2.1'])
const readLockfile = mock.fn<typeof readNpmLockfile>(async () => ({}))
const findRelease = mock.fn<typeof findEligibleRelease>(async (_name, versions) => versions[0])

mock.module('../package-manager/npm/readNpmLockfile.js', {
  namedExports: { readNpmLockfile: readLockfile }
})
mock.module('../package-manager/npm/getReleaseAgeCutoff.js', {
  namedExports: { getReleaseAgeCutoff: async () => undefined }
})
mock.module('../package-manager/npm/getNpmVersions.js', {
  namedExports: { getNpmVersions: getVersions }
})
mock.module('./findEligibleRelease.js', {
  namedExports: { findEligibleRelease: findRelease }
})
mock.module('./runWithVersions.js', { namedExports: { runWithVersions: checkTargets } })

const { checkTypePackageUpdates } = await import('./checkTypePackageUpdates.js')

const pair = { runtime: runtime.name, types: types.name, groupName: 'example' }
const parameters = {
  pkg: {
    name: 'test-project',
    version: '1.0.0',
    dependencies: { [runtime.name]: '1.0.0' },
    devDependencies: { [types.name]: '1.0.0' }
  },
  dependencyTypes: [DependencyType.Dependencies, DependencyType.DevDependencies],
  isExcluded: stubFalse,
  options: {},
  rules: []
}

await it('requires npm-check-updates to return every changed package in a matching version pair', async () => {
  assert.deepEqual(await checkTypePackageUpdates([pair], parameters), [])
  assert.deepEqual(checkTargets.mock.calls[0]?.arguments[3], { example: '1.2.4', '@types/example': '1.2.1' })

  checkTargets.mock.mockImplementation(async () => [runtime, types])
  assert.deepEqual(await checkTypePackageUpdates([pair], parameters), [
    { ...runtime, typeAlignment: { groupName: 'example' } },
    { ...types, typeAlignment: { groupName: 'example' } }
  ])
})

await it('keeps the locked runtime version when only an older compatible type update is eligible', async () => {
  readLockfile.mock.mockImplementation(async () => ({
    packages: { 'node_modules/example': { version: '1.2.4' } }
  }))
  getVersions.mock.mockImplementation(async name => name === runtime.name
    ? ['1.2.3', '1.3.4', 'invalid']
    : ['1.2.1', '1.2.2', '1.3.2', '1.4.0-beta.1'])
  findRelease.mock.mockImplementation(async (_name, versions) => versions.find(version => version !== '1.3.2'))
  checkTargets.mock.mockImplementation(async () => [types])

  const candidates = await checkTypePackageUpdates([pair], {
    ...parameters,
    rules: [{ matchesName: name => name === types.name, allowsVersion: version => version !== '1.2.2' }]
  })
  assert.deepEqual(checkTargets.mock.calls.at(-1)?.arguments[3], { '@types/example': '1.2.1' })
  assert.deepEqual(candidates, [{
    ...types,
    typeAlignment: { groupName: 'example', unchangedPackage: { name: runtime.name, version: '1.2.4' } }
  }])
})

await it('skips conflicting groups, missing declarations, and pairs with no usable updates', async () => {
  readLockfile.mock.mockImplementation(async () => ({}))
  getVersions.mock.mockImplementation(async () => [])
  checkTargets.mock.resetCalls()

  assert.deepEqual(await checkTypePackageUpdates([{ ...pair, groupName: undefined }], parameters), [])
  assert.deepEqual(await checkTypePackageUpdates([pair], { ...parameters, pkg: { ...parameters.pkg, dependencies: {} } }), [])
  assert.deepEqual(await checkTypePackageUpdates([pair], { ...parameters, pkg: { ...parameters.pkg, devDependencies: {} } }), [])
  assert.deepEqual(await checkTypePackageUpdates([pair], parameters), [])
  assert.deepEqual(await checkTypePackageUpdates([pair], {
    ...parameters,
    pkg: { ...parameters.pkg, dependencies: { example: '2.0.0' } }
  }), [])
  assert.equal(checkTargets.mock.callCount(), 0)
})

await it('skips a failed registry request but propagates unexpected errors', async () => {
  const missing = Object.assign(new ExecaError(), { exitCode: 1, shortMessage: 'Registry request failed' })
  getVersions.mock.mockImplementation(async () => { throw missing })
  assert.deepEqual(await checkTypePackageUpdates([pair], parameters), [])

  const unexpected = new Error('Unexpected registry response')
  getVersions.mock.mockImplementation(async () => { throw unexpected })
  await assert.rejects(checkTypePackageUpdates([pair], parameters), unexpected)
})
