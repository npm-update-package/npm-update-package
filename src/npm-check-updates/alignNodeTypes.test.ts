import assert from 'node:assert/strict'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import process from 'node:process'
import { after, beforeEach, describe, it } from 'node:test'
import { logger } from '../logger/logger.js'
import { cliOptions } from '../options/cliOptions.js'
import { createOptions } from '../options/createOptions.js'
import { alignNodeTypes } from './alignNodeTypes.js'

await describe('alignNodeTypes', async () => {
  const originalDirectory = process.cwd()
  const project = await mkdtemp(path.join(tmpdir(), 'npm-update-package-node-types-'))
  after(async () => {
    process.chdir(originalDirectory)
    await rm(project, { recursive: true, force: true })
  })
  process.chdir(project)
  const pkg = { name: 'example', version: '1.0.0', devDependencies: { '@types/node': '20.0.0' } }
  await writeFile(path.join(project, 'npm-update-package.config.json'), JSON.stringify({ alignNodeTypes: true, alignTypes: false }))
  const options = await createOptions(cliOptions, ['node', 'npm-update-package', '--github-token', 'test'])
  beforeEach(async () => {
    await rm(path.join(project, '.nvmrc'), { force: true })
    await rm(path.join(project, '.node-version'), { force: true })
    await writeFile(path.join(project, 'package.json'), JSON.stringify(pkg))
  })

  await it('reads the config independently of alignTypes and leaves projects without a version unchanged', async () => {
    assert.equal(options.alignNodeTypes, true)
    assert.equal(options.alignTypes, false)
    assert.equal(await alignNodeTypes(options), options)
  })

  await it('prefers .nvmrc over .node-version over volta.node and respects the specified precision', async () => {
    await writeFile(path.join(project, 'package.json'), JSON.stringify({ ...pkg, volta: { node: '20.11.1' } }))
    for (const [file, value, expected] of [
      ['', '', '~20.11.0'],
      ['.node-version', '22', '^22.0.0'],
      ['.nvmrc', '24.1', '~24.1.0'],
      ['.nvmrc', ' v22.23.5\n', '~22.23.0']
    ] as const) {
      if (file !== '') {
        await writeFile(path.join(project, file), value)
      }
      const result = await alignNodeTypes(options)
      assert.deepEqual(result.packageRules, [{ matchPackageNames: ['@types/node'], allowedVersions: expected }])
    }
  })

  await it('preserves grouping and honors explicit version constraints including globs', async () => {
    await writeFile(path.join(project, '.nvmrc'), '22')
    const group = { matchPackageNames: ['@types/*'], groupName: 'Types', alignTypes: false }
    const grouped = await alignNodeTypes({ ...options, packageRules: [group] })
    assert.deepEqual(grouped.packageRules, [group, { matchPackageNames: ['@types/node'], allowedVersions: '^22.0.0' }])
    const explicit = { ...options, packageRules: [{ ...group, allowedVersions: '^20' }] }
    assert.equal(await alignNodeTypes(explicit), explicit)
  })

  await it('warns and skips only Node types for an unsupported higher-priority version', async ({ mock }) => {
    const warn = mock.method(logger, 'warn')
    await writeFile(path.join(project, '.node-version'), '22')
    await writeFile(path.join(project, '.nvmrc'), 'lts/*')
    const result = await alignNodeTypes({ ...options, ignorePackages: ['other'] })
    assert.deepEqual(result.ignorePackages, ['other', '@types/node'])
    assert.equal(warn.mock.callCount(), 1)
    const ignored = { ...options, ignorePackages: ['@types/*'] }
    assert.equal(await alignNodeTypes(ignored), ignored)
    await writeFile(path.join(project, 'package.json'), JSON.stringify({ ...pkg, devDependencies: {} }))
    assert.equal(await alignNodeTypes(options), options)
    assert.equal(warn.mock.callCount(), 1)
  })
})
