import assert from 'node:assert/strict'
import {
  mkdtemp,
  rm,
  writeFile
} from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import {
  after,
  describe,
  it
} from 'node:test'
import { readPackageJson } from './readPackageJson.js'

await describe('readPackageJson', async () => {
  const directory = await mkdtemp(path.join(tmpdir(), 'npm-update-package-manifest-'))
  after(async () => { await rm(directory, { recursive: true, force: true }) })

  await it('returns the manifest read from disk', async () => {
    const manifestPath = path.join(directory, 'package.json')
    const manifest = {
      name: 'example',
      version: '1.0.0',
      dependencies: { 'example-dependency': '^2.0.0' }
    }
    await writeFile(manifestPath, JSON.stringify(manifest))

    assert.deepEqual(await readPackageJson(manifestPath), manifest)
  })

  await it('rejects with ENOENT when the manifest does not exist', async () => {
    await assert.rejects(readPackageJson(path.join(directory, 'missing.json')), { code: 'ENOENT' })
  })

  await it('rejects malformed JSON', async () => {
    const manifestPath = path.join(directory, 'malformed.json')
    await writeFile(manifestPath, '{')

    await assert.rejects(readPackageJson(manifestPath), SyntaxError)
  })

  await it('rejects JSON that is missing required package metadata', async () => {
    const manifestPath = path.join(directory, 'incomplete.json')
    await writeFile(manifestPath, '{"name":"example"}')

    await assert.rejects(readPackageJson(manifestPath), /Failed to parse package\.json/)
  })
})
