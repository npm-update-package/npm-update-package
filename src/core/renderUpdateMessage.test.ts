import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { DependencyType } from '../package-json/DependencyType.js'
import { parseSemVer } from '../semver/parseSemVer.js'
import { SemVerLevel } from '../semver/SemVerLevel.js'
import type { OutdatedPackage } from './OutdatedPackage.js'
import { renderUpdateMessage } from './renderUpdateMessage.js'

await describe('renderUpdateMessage', async () => {
  const react: OutdatedPackage = {
    name: 'react',
    currentVersion: parseSemVer('18.3.1'),
    newVersion: parseSemVer('19.2.0'),
    level: SemVerLevel.Major,
    dependencyType: DependencyType.Dependencies
  }

  await it('uses the package name when only the type definitions change', () => {
    const types = {
      name: '@types/react',
      currentVersion: parseSemVer('19.2.1'),
      newVersion: parseSemVer('19.2.2'),
      level: SemVerLevel.Patch,
      dependencyType: DependencyType.DevDependencies,
      typeAlignment: { groupName: 'React', unchangedPackage: { name: 'react', version: '19.2.0' } }
    }
    assert.equal(renderUpdateMessage({ name: 'React', packages: [types] }),
      'chore(deps): patch update @types/react to v19.2.2')
  })

  await it('shows the common target and normalizes whitespace in the group name', () => {
    const dom = { ...react, name: 'react-dom', currentVersion: parseSemVer('18.3.0') }
    assert.equal(renderUpdateMessage({ name: ' React\n dependencies ', packages: [react, dom] }),
      'chore(deps): update React dependencies to v19.2.0')
  })

  for (const target of ['19.2.1', '19.3.0', '20.0.0']) {
    await it(`omits the version when updating to 19.2.0 and ${target}`, () => {
      const dom = { ...react, name: 'react-dom', newVersion: parseSemVer(target) }
      assert.equal(renderUpdateMessage({ name: 'React', packages: [react, dom] }), 'chore(deps): update React')
    })
  }
})
