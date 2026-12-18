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
    currentVersion: parseSemVer('19.1.0'),
    newVersion: parseSemVer('19.2.0'),
    level: SemVerLevel.Minor,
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
      'Update dependency @types/react to v19.2.2')
  })

  await it('shows the common target and normalizes whitespace in the group name', () => {
    const dom = { ...react, name: 'react-dom', currentVersion: parseSemVer('19.0.0') }
    assert.equal(renderUpdateMessage({ name: ' React\n dependencies ', packages: [react, dom] }),
      'Update React dependencies to v19.2.0')
  })

  const major = { ...react, currentVersion: parseSemVer('18.3.1'), level: SemVerLevel.Major }

  await it('uses the target major for individual and grouped major updates', () => {
    assert.equal(renderUpdateMessage(major), 'Update dependency react to v19')
    const dom = { ...major, name: 'react-dom', newVersion: parseSemVer('19.2.1') }
    assert.equal(renderUpdateMessage({ name: 'React', packages: [major, dom] }), 'Update React to v19')
    const other = { ...dom, newVersion: parseSemVer('20.0.0') }
    assert.equal(renderUpdateMessage({ name: 'React', packages: [major, other] }), 'Update React')
  })

  await it('uses the exact target when update levels differ but versions match', () => {
    const dom = { ...major, name: 'react-dom' }
    assert.equal(renderUpdateMessage({ name: 'React', packages: [react, dom] }), 'Update React to v19.2.0')
  })

  for (const target of ['19.2.1', '19.3.0']) {
    await it(`omits the version when updating to 19.2.0 and ${target}`, () => {
      const dom = { ...react, name: 'react-dom', newVersion: parseSemVer(target) }
      assert.equal(renderUpdateMessage({ name: 'React', packages: [react, dom] }), 'Update React')
    })
  }
})
