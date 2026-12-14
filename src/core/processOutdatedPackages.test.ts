import assert from 'node:assert'
import {
  describe,
  it
} from 'node:test'
import { DependencyType } from '../package-json/DependencyType.js'
import { parseSemVer } from '../semver/parseSemVer.js'
import { SemVerLevel } from '../semver/SemVerLevel.js'
import type { OutdatedPackage } from './OutdatedPackage.js'
import type { OutdatedPackageResult } from './OutdatedPackageResult.js'
import { processOutdatedPackages } from './processOutdatedPackages.js'

await describe('processOutdatedPackages', async () => {
  await it('processes each dependency update in order', async ({ mock }) => {
    const processMock = mock.fn<Parameters<typeof processOutdatedPackages>[1]>()
    const packageToBeCreated: OutdatedPackage = {
      name: '@npm-update-package/example-1',
      currentVersion: parseSemVer('1.0.0'),
      newVersion: parseSemVer('2.0.0'),
      level: SemVerLevel.Major,
      dependencyType: DependencyType.Dependencies
    }
    const createdResult: OutdatedPackageResult = {
      status: 'created',
      outdatedPackage: packageToBeCreated
    }
    const packageToBeSkipped: OutdatedPackage = {
      name: '@npm-update-package/example-2',
      currentVersion: parseSemVer('1.0.0'),
      newVersion: parseSemVer('1.1.0'),
      level: SemVerLevel.Minor,
      dependencyType: DependencyType.Dependencies
    }
    const skippedResult: OutdatedPackageResult = {
      status: 'skipped',
      outdatedPackage: packageToBeSkipped
    }
    const packageToBeFailed: OutdatedPackage = {
      name: '@npm-update-package/example-3',
      currentVersion: parseSemVer('1.0.0'),
      newVersion: parseSemVer('1.0.1'),
      level: SemVerLevel.Patch,
      dependencyType: DependencyType.DevDependencies
    }
    const failedResult: OutdatedPackageResult = {
      status: 'failed',
      outdatedPackage: packageToBeFailed,
      error: new Error('Failed to update package')
    }
    const processMockImplementation: Parameters<typeof processOutdatedPackages>[1] = async (outdatedPackage) => {
      switch (outdatedPackage.name) {
        case packageToBeCreated.name:
          return createdResult
        case packageToBeSkipped.name:
          return skippedResult
        case packageToBeFailed.name:
          return failedResult
        default:
          throw new Error('error')
      }
    }
    processMock.mock.mockImplementation(processMockImplementation)

    const actual = await processOutdatedPackages([
      packageToBeCreated,
      packageToBeSkipped,
      packageToBeFailed
    ], processMock)

    assert.deepStrictEqual(actual, [
      createdResult,
      skippedResult,
      failedResult
    ])
    assert.strictEqual(processMock.mock.callCount(), 3)
    assert.deepStrictEqual(processMock.mock.calls.map(call => call.arguments), [
      [packageToBeCreated],
      [packageToBeSkipped],
      [packageToBeFailed]
    ])
  })
})
