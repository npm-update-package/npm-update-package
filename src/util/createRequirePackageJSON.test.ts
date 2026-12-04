import assert from 'node:assert/strict'
import {
  mkdtemp,
  rm,
  writeFile
} from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { it } from 'node:test'
import { createRequirePackageJSON } from './createRequirePackageJSON.js'

await it('createRequirePackageJSON rejects a manifest without required metadata', async (context) => {
  const directory = await mkdtemp(path.join(tmpdir(), 'npm-update-package-metadata-'))
  context.after(async () => { await rm(directory, { recursive: true, force: true }) })
  await writeFile(path.join(directory, 'package.json'), JSON.stringify({ name: 'no-version' }))
  const requirePackageJSON = createRequirePackageJSON(path.join(directory, 'entry.js'))

  assert.throws(() => requirePackageJSON('./package.json'), /Invalid package.json/)
})
