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
    await writeFile(path.join(project, 'package.json'), JSON.stringify(pkg))
  })

  await it('reads the config independently of alignTypes and leaves projects without a version unchanged', async () => {
    assert.equal(options.alignNodeTypes, true)
    assert.equal(options.alignTypes, false)
    assert.equal(await alignNodeTypes(options), options)
  })

  await it('preserves grouping and honors explicit version constraints including globs', async () => {
    await writeFile(path.join(project, 'package.json'), JSON.stringify({
      ...pkg, engines: { node: '^22.12.3 || ^24.0.0' }
    }))
    const group = { matchPackageNames: ['@types/*'], groupName: 'Types', alignTypes: false }
    const grouped = await alignNodeTypes({ ...options, packageRules: [group] })
    assert.deepEqual(grouped.packageRules, [group, { matchPackageNames: ['@types/node'], allowedVersions: '~22.12.0' }])
    const explicit = { ...grouped, packageRules: [{ ...group, allowedVersions: '^20' }] }
    assert.equal(await alignNodeTypes(explicit), explicit)
  })

  await it('warns and skips only Node types for an invalid engines.node range', async ({ mock }) => {
    const warn = mock.method(logger, 'warn')
    const engines = { node: 'invalid' }
    await writeFile(path.join(project, 'package.json'), JSON.stringify({ ...pkg, engines }))
    const result = await alignNodeTypes({ ...options, ignorePackages: ['other'] })
    assert.deepEqual(result.ignorePackages, ['other', '@types/node'])
    assert.equal(warn.mock.callCount(), 1)
    const ignored = { ...options, ignorePackages: ['@types/*'] }
    assert.equal(await alignNodeTypes(ignored), ignored)
    await writeFile(path.join(project, 'package.json'), JSON.stringify({ ...pkg, engines, devDependencies: {} }))
    assert.equal(await alignNodeTypes(options), options)
    assert.equal(warn.mock.callCount(), 1)
  })
})
