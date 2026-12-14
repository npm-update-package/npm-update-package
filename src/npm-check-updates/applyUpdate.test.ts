import assert from 'node:assert/strict'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import process from 'node:process'
import { it } from 'node:test'
import type { OutdatedPackage } from '../core/OutdatedPackage.js'
import { DependencyType } from '../package-json/DependencyType.js'
import { readPackageJson } from '../package-json/readPackageJson.js'
import { parseSemVer } from '../semver/parseSemVer.js'
import { SemVerLevel } from '../semver/SemVerLevel.js'
import { applyUpdate } from './applyUpdate.js'
import { compilePackageVersionRules } from './compilePackageVersionRules.js'

await it('writes the exact target while preserving the range and skips downgrades', async (context) => {
  const originalDirectory = process.cwd()
  const project = await mkdtemp(path.join(tmpdir(), 'npm-update-package-apply-tests-'))
  context.after(async () => {
    process.chdir(originalDirectory)
    await rm(project, { force: true, recursive: true })
  })
  process.chdir(project)

  const manifest = {
    name: 'test-project',
    version: '1.0.0',
    dependencies: {
      'eligible-package': '^1.0.0',
      'locked-ahead': '^1.0.0',
      'declared-ahead': '^1.0.0'
    },
    devDependencies: {
      'declared-ahead': '^2.0.0'
    }
  }
  await writeFile('package.json', JSON.stringify(manifest))
  await writeFile('package-lock.json', JSON.stringify({
    lockfileVersion: 3,
    packages: { 'node_modules/locked-ahead': { version: '2.0.0' } }
  }))

  const [rule] = compilePackageVersionRules([{ matchPackageNames: ['*'], allowedVersions: '1.2.0' }])
  assert.ok(rule)
  const dependencyTypes = [DependencyType.Dependencies, DependencyType.DevDependencies]
  const candidate: OutdatedPackage = {
    name: 'eligible-package',
    currentVersion: parseSemVer('1.0.0'),
    newVersion: parseSemVer('1.2.0'),
    level: SemVerLevel.Minor,
    dependencyType: DependencyType.Dependencies
  }
  assert.deepEqual(await applyUpdate({ ...candidate, name: 'locked-ahead' }, dependencyTypes, rule), [])
  assert.deepEqual(await applyUpdate({ ...candidate, name: 'declared-ahead' }, dependencyTypes, rule), [])
  assert.deepEqual(await applyUpdate(candidate, dependencyTypes, rule), [candidate])
  assert.deepEqual(await readPackageJson('package.json'), {
    ...manifest,
    dependencies: { ...manifest.dependencies, 'eligible-package': '^1.2.0' }
  })
})
