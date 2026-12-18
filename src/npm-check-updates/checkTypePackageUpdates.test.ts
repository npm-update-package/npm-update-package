import assert from 'node:assert/strict'
import { it, mock } from 'node:test'
import type { OutdatedPackage } from '../core/OutdatedPackage.js'
import { DependencyType } from '../package-json/DependencyType.js'
import { parseSemVer } from '../semver/parseSemVer.js'
import { SemVerLevel } from '../semver/SemVerLevel.js'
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

mock.module('../package-manager/npm/readNpmLockfile.js', {
  namedExports: { readNpmLockfile: async () => ({}) }
})
mock.module('../package-manager/npm/getReleaseAgeCutoff.js', {
  namedExports: { getReleaseAgeCutoff: async () => undefined }
})
mock.module('../package-manager/npm/getNpmVersions.js', {
  namedExports: {
    getNpmVersions: async (name: string) => name === runtime.name ? ['1.2.4', '2.0.0'] : ['1.2.1']
  }
})
mock.module('./findEligibleRelease.js', {
  namedExports: { findEligibleRelease: async (_name: string, versions: string[]) => versions[0] }
})
mock.module('./runWithVersions.js', { namedExports: { runWithVersions: checkTargets } })

const { checkTypePackageUpdates } = await import('./checkTypePackageUpdates.js')

await it('requires npm-check-updates to return every changed package in a matching version pair', async () => {
  const pair = { runtime: runtime.name, types: types.name, groupName: 'example' }
  const pkg = {
    name: 'test-project',
    version: '1.0.0',
    dependencies: { [runtime.name]: '1.0.0' },
    devDependencies: { [types.name]: '1.0.0' }
  }
  const parameters = {
    pkg,
    dependencyTypes: [DependencyType.Dependencies, DependencyType.DevDependencies],
    ignorePackages: undefined,
    options: {},
    rules: []
  }

  assert.deepEqual(await checkTypePackageUpdates([pair], parameters), [])
  assert.deepEqual(checkTargets.mock.calls[0]?.arguments[3], { example: '1.2.4', '@types/example': '1.2.1' })

  checkTargets.mock.mockImplementation(async () => [runtime, types])
  assert.deepEqual(await checkTypePackageUpdates([pair], parameters), [
    { ...runtime, typeAlignment: { groupName: 'example' } },
    { ...types, typeAlignment: { groupName: 'example' } }
  ])
})
