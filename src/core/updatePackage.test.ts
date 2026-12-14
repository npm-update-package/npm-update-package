import assert from 'node:assert'
import {
  afterEach,
  describe,
  it,
  mock
} from 'node:test'
import { DependencyType } from '../package-json/DependencyType.js'
import type { PackageManager } from '../package-manager/PackageManager.js'
import { parseSemVer } from '../semver/parseSemVer.js'
import { SemVerLevel } from '../semver/SemVerLevel.js'
import type { OutdatedPackage } from './OutdatedPackage.js'
import { updatePackage } from './updatePackage.js'

await describe('updatePackage', async () => {
  const installMock = mock.fn<PackageManager['install']>()
  const packageManager = { install: installMock }
  const updateManifest = mock.fn<Parameters<typeof updatePackage>[1]>()
  const outdatedPackage: OutdatedPackage = {
    name: '@npm-update-package/example',
    currentVersion: parseSemVer('1.0.0'),
    newVersion: parseSemVer('2.0.0'),
    level: SemVerLevel.Major,
    dependencyType: DependencyType.Dependencies
  }

  afterEach(() => {
    installMock.mock.resetCalls()
    updateManifest.mock.resetCalls()
  })

  await it('returns undefined if succeeded to install package', async () => {
    updateManifest.mock.mockImplementation(() => Promise.resolve([outdatedPackage]))
    installMock.mock.mockImplementation(async () => { await Promise.resolve() })

    await updatePackage(outdatedPackage, updateManifest, packageManager)

    assert.strictEqual(updateManifest.mock.callCount(), 1)
    assert.deepStrictEqual(updateManifest.mock.calls.map(call => call.arguments), [
      [outdatedPackage]
    ])
    assert.strictEqual(installMock.mock.callCount(), 1)
    assert.deepStrictEqual(installMock.mock.calls.map(call => call.arguments), [
      []
    ])
  })

  await it('throws error if failed to install package', async () => {
    updateManifest.mock.mockImplementation(() => Promise.resolve([]))
    installMock.mock.mockImplementation(async () => { await Promise.resolve() })

    await assert.rejects(updatePackage(outdatedPackage, updateManifest, packageManager), Error)

    assert.strictEqual(updateManifest.mock.callCount(), 1)
    assert.deepStrictEqual(updateManifest.mock.calls.map(call => call.arguments), [
      [outdatedPackage]
    ])
    assert.strictEqual(installMock.mock.callCount(), 0)
  })
})
