import assert from 'node:assert/strict'
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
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
  const options = await createOptions(cliOptions, ['node', 'npm-update-package', '--github-token', 'test'])
  beforeEach(async () => {
    await rm(path.join(project, '.nvmrc'), { force: true })
    await rm(path.join(project, '.node-version'), { force: true })
    await writeFile(path.join(project, 'package.json'), JSON.stringify(pkg))
  })

  await it('leaves projects without a version unchanged', async () => {
    assert.equal(options.alignTypes, true)
    assert.equal(await alignNodeTypes(options), options)
  })

  await it('uses the last matching alignTypes setting for @types/node over the global default', async () => {
    await writeFile(path.join(project, '.nvmrc'), '22')
    const selected = { ...options, nodeVersionSource: 'nvmrc' } as const
    const disabled = { ...selected, alignTypes: false }
    assert.equal(await alignNodeTypes(disabled), disabled)

    const off = { matchPackageNames: ['@types/*'], alignTypes: false }
    const on = { matchPackageNames: ['@types/node'], alignTypes: true }
    const excluded = { ...selected, packageRules: [on, off] }
    assert.equal(await alignNodeTypes(excluded), excluded)

    const enabled = await alignNodeTypes({ ...disabled, packageRules: [off, on] })
    assert.deepEqual(enabled.packageRules, [off, on, { matchPackageNames: ['@types/node'], allowedVersions: '^22.0.0' }])
  })

  await it('reads only the selected source and defaults to the minimum engines.node version', async () => {
    await writeFile(path.join(project, 'package.json'), JSON.stringify({
      ...pkg,
      engines: { node: '^22.12.3 || ^24.0.0' },
      volta: { node: '20.11.1' }
    }))
    await writeFile(path.join(project, '.node-version'), '22')
    await writeFile(path.join(project, '.nvmrc'), ' v22.23.5\n')
    assert.equal(options.nodeVersionSource, 'engines')
    for (const [nodeVersionSource, expected] of [
      ['engines', '~22.12.0'],
      ['volta', '~20.11.0'],
      ['node-version', '^22.0.0'],
      ['nvmrc', '~22.23.0']
    ] as const) {
      const result = await alignNodeTypes({ ...options, nodeVersionSource })
      assert.deepEqual(result.packageRules, [{ matchPackageNames: ['@types/node'], allowedVersions: expected }])
    }
  })

  await it('does not fall back to other sources when the selected setting is missing', async () => {
    await writeFile(path.join(project, '.node-version'), '22')
    for (const nodeVersionSource of ['engines', 'volta', 'nvmrc'] as const) {
      const selected = { ...options, nodeVersionSource }
      assert.equal(await alignNodeTypes(selected), selected)
    }
  })

  await it('propagates read errors when the selected file is a directory', async context => {
    const file = path.join(project, '.nvmrc')
    await mkdir(file)
    context.after(async () => { await rm(file, { recursive: true }) })
    await assert.rejects(alignNodeTypes({ ...options, nodeVersionSource: 'nvmrc' }), { code: 'EISDIR' })
  })

  await it('preserves grouping and honors explicit version constraints including globs', async () => {
    await writeFile(path.join(project, '.nvmrc'), '22')
    const group = { matchPackageNames: ['@types/*'], groupName: 'Types' }
    const grouped = await alignNodeTypes({ ...options, nodeVersionSource: 'nvmrc', packageRules: [group] })
    assert.deepEqual(grouped.packageRules, [group, { matchPackageNames: ['@types/node'], allowedVersions: '^22.0.0' }])
    const explicit = { ...grouped, packageRules: [{ ...group, allowedVersions: '^20' }] }
    assert.equal(await alignNodeTypes(explicit), explicit)
  })

  await it('restores Node.js alignment after null but honors an explicit wildcard', async () => {
    await writeFile(path.join(project, '.nvmrc'), '22')
    const selected = { ...options, nodeVersionSource: 'nvmrc' } as const
    const matchPackageNames = ['@types/node']
    const wildcard = { matchPackageNames, allowedVersions: '*' }
    const explicit = { ...selected, packageRules: [wildcard] }
    assert.equal(await alignNodeTypes(explicit), explicit)
    // eslint-disable-next-line unicorn/no-null -- Explicit null restores Node.js alignment.
    const packageRules = [wildcard, { matchPackageNames, allowedVersions: null }]
    const result = await alignNodeTypes({ ...selected, packageRules })
    assert.deepEqual(result.packageRules, [...packageRules, { matchPackageNames, allowedVersions: '^22.0.0' }])
  })

  await it('warns and skips only Node types for an unsupported version without falling back', async ({ mock }) => {
    const warn = mock.method(logger, 'warn')
    await writeFile(path.join(project, '.node-version'), '22')
    await writeFile(path.join(project, '.nvmrc'), 'lts/*')
    const selected = { ...options, nodeVersionSource: 'nvmrc' } as const
    const result = await alignNodeTypes({ ...selected, ignoreDeps: ['other'] })
    assert.deepEqual(result.ignoreDeps, ['other', '@types/node'])
    assert.equal(warn.mock.callCount(), 1)
    const ignored = { ...selected, packageRules: [{ matchPackageNames: ['@types/*'], enabled: false }] }
    assert.equal(await alignNodeTypes(ignored), ignored)
    await writeFile(path.join(project, 'package.json'), JSON.stringify({ ...pkg, devDependencies: {} }))
    assert.equal(await alignNodeTypes(selected), selected)
    assert.equal(warn.mock.callCount(), 1)
  })
})
