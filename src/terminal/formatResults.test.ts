import assert from 'node:assert/strict'
import { it } from 'node:test'
import { DependencyType } from '../package-json/DependencyType.js'
import { parseSemVer } from '../semver/parseSemVer.js'
import { SemVerLevel } from '../semver/SemVerLevel.js'
import { formatResults } from './formatResults.js'

await it('expands columns for long versions and reports a single package', () => {
  const output = formatResults([{
    status: 'failed',
    error: new Error('update failed'),
    outdatedPackage: {
      name: 'pkg',
      currentVersion: parseSemVer('10.20.30'),
      newVersion: parseSemVer('100.20.30'),
      level: SemVerLevel.Major,
      dependencyType: DependencyType.Dependencies
    }
  }])

  assert.equal(output, `Processed 1 package:

Package  Current   Target     Status
-------  --------  ---------  ------
pkg      10.20.30  100.20.30  failed

Created: 0, Skipped: 0, Failed: 1`)
})
