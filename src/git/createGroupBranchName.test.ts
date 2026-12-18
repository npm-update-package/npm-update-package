import assert from 'node:assert/strict'
import { it } from 'node:test'
import type { PackageUpdateGroup } from '../core/PackageUpdateGroup.js'
import { DependencyType } from '../package-json/DependencyType.js'
import { parseSemVer } from '../semver/parseSemVer.js'
import { SemVerLevel } from '../semver/SemVerLevel.js'
import { createGroupBranchName } from './createGroupBranchName.js'

const group: PackageUpdateGroup = {
  name: 'Grouped npm dependencies',
  packages: [{
    name: 'is-number',
    currentVersion: parseSemVer('4.0.0'),
    newVersion: parseSemVer('5.0.0'),
    level: SemVerLevel.Major,
    dependencyType: DependencyType.Dependencies
  }]
}

it('uses a readable and Git-safe group name in the branch', () => {
  assert.equal(createGroupBranchName(group), 'npm-update-package/groups/grouped-npm-dependencies')
  assert.match(createGroupBranchName({ ...group, name: ' Ｊｅｓｔ/@型定義.. ' }), /\/jest-型定義$/)
  assert.match(createGroupBranchName({ ...group, name: '🧪' }), /\/group$/)
  assert.match(createGroupBranchName({ ...group, name: '長'.repeat(60) }), /\/長{48}$/u)
})

it('distinguishes later update targets and names that share a slug', () => {
  const branch = createGroupBranchName(group, true)
  assert.match(branch, /grouped-npm-dependencies--[a-f0-9]{24}$/)
  assert.notEqual(createGroupBranchName({ ...group, name: 'grouped-npm-dependencies' }, true), branch)
  assert.notEqual(createGroupBranchName({
    ...group,
    packages: [{ ...group.packages[0], newVersion: parseSemVer('6.0.0') }]
  }, true), branch)
})
