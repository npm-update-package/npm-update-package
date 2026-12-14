import assert from 'node:assert'
import {
  afterEach,
  describe,
  it,
  mock
} from 'node:test'
import { compilePackageVersionRules } from '../npm-check-updates/compilePackageVersionRules.js'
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

  await it('applies and locks the version selected by the matching package rule', async () => {
    const [rule] = compilePackageVersionRules([{ matchPackageNames: [outdatedPackage.name], allowedVersions: '2.0.0' }])
    assert.ok(rule)
    updateManifest.mock.mockImplementation(() => Promise.resolve([outdatedPackage]))
    installMock.mock.mockImplementation(async () => { await Promise.resolve() })

    await updatePackage(outdatedPackage, updateManifest, packageManager, rule)

    assert.deepStrictEqual(updateManifest.mock.calls.map(call => call.arguments), [[outdatedPackage, rule]])
    assert.deepStrictEqual(installMock.mock.calls.map(call => call.arguments), [[{
      name: outdatedPackage.name,
      version: outdatedPackage.newVersion.version
    }]])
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
