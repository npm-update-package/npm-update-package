import assert from 'node:assert/strict'
import { it } from 'node:test'
import { DependencyType } from '../package-json/DependencyType.js'
import { parseSemVer } from '../semver/parseSemVer.js'
import { SemVerLevel } from '../semver/SemVerLevel.js'
import { groupOutdatedPackages } from './groupOutdatedPackages.js'
import type { OutdatedPackage } from './OutdatedPackage.js'

it('keeps paired candidates together and still applies grouping rules to ordinary candidates', () => {
  const runtime: OutdatedPackage = {
    name: 'example',
    currentVersion: parseSemVer('1.0.0'),
    newVersion: parseSemVer('1.1.0'),
    level: SemVerLevel.Minor,
    dependencyType: DependencyType.Dependencies,
    typeAlignment: { groupName: 'example' }
  }
  const types = { ...runtime, name: '@types/example' }
  const ordinary = {
    name: 'ordinary',
    currentVersion: runtime.currentVersion,
    newVersion: runtime.newVersion,
    level: runtime.level,
    dependencyType: runtime.dependencyType
  }
  const rules = [{ groupName: 'configured', matchesName: (name: string) => [runtime.name, types.name, ordinary.name].includes(name) }]

  assert.deepEqual(groupOutdatedPackages([runtime, ordinary, types], rules), [
    { name: 'example', packages: [runtime, types] },
    { name: 'configured', packages: [ordinary] }
  ])
})
