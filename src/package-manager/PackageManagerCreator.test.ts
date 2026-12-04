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
  it
} from 'node:test'
import type { Options } from '../options/Options.js'
import { Terminal } from '../terminal/Terminal.js'
import { Npm } from './npm/Npm.js'
import { PackageManagerCreator } from './PackageManagerCreator.js'
import { PackageManagerName } from './PackageManagerName.js'
import { Yarn } from './yarn/Yarn.js'

await describe('PackageManagerCreator', async () => {
  const terminal = new Terminal()

  await it('uses an explicit npm or Yarn option', async () => {
    const npm = new PackageManagerCreator({ packageManager: PackageManagerName.Npm } as Options)
    const yarn = new PackageManagerCreator({ packageManager: PackageManagerName.Yarn } as Options)

    assert.ok(await npm.create(terminal) instanceof Npm)
    assert.ok(await yarn.create(terminal) instanceof Yarn)
  })

  await it('uses lock-file detection when there is no explicit option', async (context) => {
    const originalDirectory = process.cwd()
    const directory = await mkdtemp(path.join(tmpdir(), 'npm-update-package-manager-'))
    context.after(async () => {
      process.chdir(originalDirectory)
      await rm(directory, { recursive: true, force: true })
    })
    await writeFile(path.join(directory, 'yarn.lock'), '')
    process.chdir(directory)

    const creator = new PackageManagerCreator({} as Options)

    assert.ok(await creator.create(terminal) instanceof Yarn)
  })
})
