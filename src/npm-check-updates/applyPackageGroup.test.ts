import assert from 'node:assert/strict'
import { ExecaError } from 'execa'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import process from 'node:process'
import { it, mock } from 'node:test'
import type { PackageUpdateGroup } from '../core/PackageUpdateGroup.js'
import { DependencyType } from '../package-json/DependencyType.js'
import { readPackageJson } from '../package-json/readPackageJson.js'
import { parseSemVer } from '../semver/parseSemVer.js'
import { SemVerLevel } from '../semver/SemVerLevel.js'
import type { runCommand } from '../terminal/runCommand.js'

const run = mock.fn<typeof runCommand>()
mock.module('execa', {
  namedExports: {
    ExecaError,
    execa: async (command: string, args: string[]) => ({ stdout: await run(command, ...args) })
  }
})
const { applyPackageGroup } = await import('./applyPackageGroup.js')

await it('applies and verifies both selected versions with one npm installation', async context => {
  const originalDirectory = process.cwd()
  const project = await mkdtemp(path.join(tmpdir(), 'npm-update-package-group-'))
  context.after(async () => {
    process.chdir(originalDirectory)
    await rm(project, { recursive: true, force: true })
  })
  process.chdir(project)
  await writeFile('package.json', JSON.stringify({
    name: 'group-test-project',
    version: '1.0.0',
    dependencies: { first: '^1.0.0', second: '~1.0.0' }
  }))
  await writeFile('package-lock.json', '{}')

  const first = {
    name: 'first',
    currentVersion: parseSemVer('1.0.0'),
    newVersion: parseSemVer('1.1.0'),
    level: SemVerLevel.Minor,
    dependencyType: DependencyType.Dependencies
  }
  const group: PackageUpdateGroup = {
    name: 'Related packages',
    packages: [first, { ...first, name: 'second' }]
  }
  const dependencyTypes = [DependencyType.Dependencies]
  run.mock.mockImplementation(async (_command, ...args) => {
    if (args.includes('--package-lock-only')) {
      await writeFile('package-lock.json', JSON.stringify({
        packages: {
          'node_modules/first': { version: '1.1.0' },
          'node_modules/second': { version: '1.1.0' }
        }
      }))
    }
    return ''
  })

  await applyPackageGroup(group, dependencyTypes, 'package.json', 'package-lock.json')

  const updatedManifest = await readPackageJson('package.json')
  assert.deepEqual(updatedManifest.dependencies, { first: '^1.1.0', second: '~1.1.0' })
  assert.deepEqual(run.mock.calls.map(({ arguments: args }) => args), [
    ['npm', 'install', '--package-lock-only', '--ignore-scripts', '--', 'first@1.1.0', 'second@1.1.0'],
    ['npm', 'install']
  ])
  await assert.rejects(applyPackageGroup(group, dependencyTypes, 'package.json', 'package-lock.json'), /Failed to update all packages/)
  assert.equal(run.mock.callCount(), 2)
})
