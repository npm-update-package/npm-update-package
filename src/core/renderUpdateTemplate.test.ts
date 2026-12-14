import assert from 'node:assert'
import {
  describe,
  it
} from 'node:test'
import { DependencyType } from '../package-json/DependencyType.js'
import { parseSemVer } from '../semver/parseSemVer.js'
import { SemVerLevel } from '../semver/SemVerLevel.js'
import { renderUpdateTemplate } from './renderUpdateTemplate.js'

await describe('renderUpdateTemplate', async () => {
  await it('renders the dependency update template', () => {
    const template = 'chore({{{dependencyType}}}): {{{level}}} update {{{packageName}}} from {{{currentVersion}}} to v{{{newVersion}}}'

    const actual = renderUpdateTemplate(template, {
      name: '@npm-update-package/example',
      currentVersion: parseSemVer('1.0.0'),
      newVersion: parseSemVer('2.0.0'),
      level: SemVerLevel.Major,
      dependencyType: DependencyType.Dependencies
    })

    assert.strictEqual(actual, 'chore(dependencies): major update @npm-update-package/example from 1.0.0 to v2.0.0')
  })
})
