import assert from 'node:assert'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import process from 'node:process'
import {
  afterEach,
  describe,
  it,
  mock
} from 'node:test'
import type { runCommand } from '../../terminal/runCommand.js'

const runMock = mock.fn<typeof runCommand>()
mock.module('execa', {
  namedExports: {
    execa: async (command: string, args: string[]) => ({ stdout: await runMock(command, ...args) })
  }
})
const { Npm } = await import('./Npm.js')

await describe('Npm', async () => {
  const npm = new Npm()

  afterEach(() => {
    runMock.mock.resetCalls()
  })

  await describe('getVersions', async () => {
    await describe('calls `npm info <package-name> versions --json', async () => {
      const packageName = '@npm-update-package/example'

      await it('returns versions if stdout is valid', async () => {
        const expected = [
          '1.0.0',
          '2.0.0'
        ]
        runMock.mock.mockImplementation(async () => await Promise.resolve(JSON.stringify(expected)))

        const actual = await npm.getVersions(packageName)

        assert.deepStrictEqual(actual, expected)
        assert.strictEqual(runMock.mock.callCount(), 1)
        assert.deepStrictEqual(runMock.mock.calls.map(call => call.arguments), [
          ['npm', 'info', packageName, 'versions', '--json']
        ])
      })

      await it('throws error if stdout is invalid', async () => {
        runMock.mock.mockImplementation(async () => await Promise.resolve(JSON.stringify({})))

        await assert.rejects(async () => await npm.getVersions(packageName), Error)

        assert.strictEqual(runMock.mock.callCount(), 1)
        assert.deepStrictEqual(runMock.mock.calls.map(call => call.arguments), [
          ['npm', 'info', packageName, 'versions', '--json']
        ])
      })
    })
  })

  await describe('install', async () => {
    await it('calls `npm install', async () => {
      runMock.mock.mockImplementation(async () => await Promise.resolve(''))

      await npm.install()

      assert.strictEqual(runMock.mock.callCount(), 1)
      assert.deepStrictEqual(runMock.mock.calls.map(call => call.arguments), [
        ['npm', 'install']
      ])
    })

    await it('preserves the manifest range and verifies the exact release in the lockfile', async (context) => {
      const originalDirectory = process.cwd()
      const directory = await mkdtemp(path.join(tmpdir(), 'npm-update-package-npm-'))
      context.after(async () => {
        process.chdir(originalDirectory)
        await rm(directory, { recursive: true, force: true })
      })
      process.chdir(directory)

      const manifest = '{"dependencies":{"example":"^1.2.3"}}'
      await writeFile(npm.packageFile, manifest)
      const selection = { name: 'example', version: '1.2.3' }
      let lockFile: unknown = { packages: { 'node_modules/example': { version: '1.2.3' } } }
      runMock.mock.mockImplementation(async (_command, ...args) => {
        if (args.includes('--package-lock-only')) {
          assert.equal(args.at(-1), 'example@1.2.3')
          await writeFile(npm.packageFile, '{"dependencies":{"example":"1.2.3"}}')
          await writeFile(npm.lockFile, JSON.stringify(lockFile))
        } else {
          assert.deepEqual(args, ['install'])
          assert.equal(await readFile(npm.packageFile, 'utf8'), manifest)
        }
        return ''
      })

      await npm.install(selection)
      lockFile = { dependencies: { example: { version: '1.2.3' } } }
      await npm.install(selection)
      lockFile = { packages: { 'node_modules/example': { version: '1.3.0' } } }
      await assert.rejects(npm.install(selection), /Failed to lock example to 1\.2\.3/)
      lockFile = { packages: false }
      await assert.rejects(npm.install(selection), /Failed to lock example to 1\.2\.3/)
      assert.equal(await readFile(npm.packageFile, 'utf8'), manifest)
    })
  })
})
