import assert from 'node:assert/strict'
import {
  mkdtemp,
  rm,
  writeFile
} from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import process from 'node:process'
import {
  describe,
  it,
  type TestContext
} from 'node:test'
import { detectPackageManager } from './detectPackageManager.js'
import { PackageManagerName } from './PackageManagerName.js'

const setup = async (context: TestContext) => {
  const originalDirectory = process.cwd()
  const directory = await mkdtemp(path.join(tmpdir(), 'npm-update-package-locks-'))
  context.after(async () => {
    process.chdir(originalDirectory)
    await rm(directory, { recursive: true, force: true })
  })
  process.chdir(directory)
}

await describe('detectPackageManager', async () => {
  await it('prefers npm when both lock files exist', async (context) => {
    await setup(context)
    await writeFile('package-lock.json', '{}')
    await writeFile('yarn.lock', '')

    assert.equal(await detectPackageManager(), PackageManagerName.Npm)
  })

  await it('selects Yarn when its lock file is the only one', async (context) => {
    await setup(context)
    await writeFile('yarn.lock', '')

    assert.equal(await detectPackageManager(), PackageManagerName.Yarn)
  })

  await it('rejects a project without a lock file', async (context) => {
    await setup(context)

    await assert.rejects(detectPackageManager(), { message: 'No lock file exists.' })
  })
})
