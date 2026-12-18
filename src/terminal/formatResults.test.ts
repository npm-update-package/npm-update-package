import assert from 'node:assert/strict'
import { it } from 'node:test'
import type { OutdatedPackageResult } from '../core/OutdatedPackageResult.js'
import { DependencyType } from '../package-json/DependencyType.js'
import { parseSemVer } from '../semver/parseSemVer.js'
import { SemVerLevel } from '../semver/SemVerLevel.js'
import { formatResults } from './formatResults.js'

const result = (
  name: string,
  status: OutdatedPackageResult['status'],
  current = '1.0.0',
  target = '2.0.0'
): OutdatedPackageResult => {
  const outdatedPackage = {
    name,
    currentVersion: parseSemVer(current),
    newVersion: parseSemVer(target),
    level: SemVerLevel.Major,
    dependencyType: DependencyType.Dependencies
  }
  return status === 'failed'
    ? { status, outdatedPackage, error: new Error('update failed') }
    : { status, outdatedPackage }
}

await it('expands columns for long versions and reports a single package', () => {
  const output = formatResults([result('pkg', 'failed', '10.20.30', '100.20.30')])

  assert.equal(output, `Processed 1 package:

Package  Current   Target     Status
-------  --------  ---------  ------
pkg      10.20.30  100.20.30  failed

Created: 0, Skipped: 0, Failed: 1`)
})

await it('uses header widths and zero counts when there are no results', () => {
  assert.equal(formatResults([]), `Processed 0 packages:

Package  Current  Target  Status
-------  -------  ------  ------

Created: 0, Skipped: 0, Failed: 0`)
})

for (const [status, summary] of [
  ['created', 'Created: 2, Skipped: 0, Failed: 0'],
  ['skipped', 'Created: 0, Skipped: 2, Failed: 0'],
  ['failed', 'Created: 0, Skipped: 0, Failed: 2']
] as const) {
  await it(`counts both packages when all results are ${status}`, () => {
    const lines = formatResults([result('a', status), result('b', status)]).split('\n')
    assert.deepEqual(lines.slice(4), [
      `a        1.0.0    2.0.0   ${status}`,
      `b        1.0.0    2.0.0   ${status}`,
      '',
      summary
    ])
  })
}

await it('aligns independently sized columns and keeps interleaved results in processing order', () => {
  const output = formatResults([
    result('z', 'failed', '10.20.30', '11.0.0'),
    result('@scope/long-name', 'created'),
    result('a', 'failed', '3.0.0', '100.20.30'),
    result('b', 'skipped'),
    result('c', 'created'),
    result('d', 'failed')
  ])

  assert.equal(output, `Processed 6 packages:

Package           Current   Target     Status
----------------  --------  ---------  -------
z                 10.20.30  11.0.0     failed
@scope/long-name  1.0.0     2.0.0      created
a                 3.0.0     100.20.30  failed
b                 1.0.0     2.0.0      skipped
c                 1.0.0     2.0.0      created
d                 1.0.0     2.0.0      failed

Created: 2, Skipped: 1, Failed: 3`)
})
