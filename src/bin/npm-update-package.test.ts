import assert from 'node:assert/strict'
import {
  mkdir,
  mkdtemp,
  readdir,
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
import { fileURLToPath } from 'node:url'
import { execa } from 'execa'

const cliPath = fileURLToPath(new URL('npm-update-package.ts', import.meta.url))
const cliArgs = ['--import', import.meta.resolve('tsx/esm'), cliPath]

await describe('npm-update-package CLI', async () => {
  await it('prints help without requiring a token', async () => {
    const { stdout } = await execa(process.execPath, [...cliArgs, '--help'])

    assert.match(stdout, /Usage: npm-update-package/)
    assert.match(stdout, /--github-token/)
  })

  await it('exits with code 1 if the required token is absent', async () => {
    const result = await execa(process.execPath, cliArgs, { reject: false })

    assert.equal(result.exitCode, 1)
    assert.match(result.stderr, /Failed to parse command-line options/)
  })

  await it('rejects the removed package manager option', async () => {
    const result = await execa(process.execPath, [
      ...cliArgs, '--github-token', 'test-token', '--package-manager', 'npm'
    ], { reject: false })

    assert.equal(result.exitCode, 1)
    assert.match(result.stderr, /unknown option '--package-manager'/)
  })

  for (const lockfiles of [['yarn.lock'], ['yarn.lock', 'package-lock.json']]) {
    await it(`rejects ${lockfiles.join(' and ')} without changing the project files`, async (context) => {
      const directory = await mkdtemp(path.join(tmpdir(), 'npm-update-package-cli-'))
      context.after(async () => { await rm(directory, { recursive: true, force: true }) })
      await writeFile(path.join(directory, 'package.json'), JSON.stringify({ name: 'test-project', version: '1.0.0' }))
      for (const lockfile of lockfiles) {
        await writeFile(path.join(directory, lockfile), '')
      }

      const result = await execa(process.execPath, [
        ...cliArgs, '--github-token', 'test-token'
      ], { cwd: directory, reject: false })

      assert.equal(result.exitCode, 1)
      assert.match(result.stderr, /Yarn projects are no longer supported/)
      assert.deepEqual(new Set(await readdir(directory)), new Set(['package.json', ...lockfiles]))
    })
  }

  await it('rejects a project declaring Yarn even when an npm lockfile exists', async (context) => {
    const directory = await mkdtemp(path.join(tmpdir(), 'npm-update-package-cli-'))
    context.after(async () => { await rm(directory, { recursive: true, force: true }) })
    await writeFile(path.join(directory, 'package.json'), JSON.stringify({
      name: 'test-project',
      version: '1.0.0',
      packageManager: 'yarn@1.22.22'
    }))
    await writeFile(path.join(directory, 'package-lock.json'), '{}')

    const result = await execa(process.execPath, [
      ...cliArgs, '--github-token', 'test-token'
    ], { cwd: directory, reject: false })

    assert.equal(result.exitCode, 1)
    assert.match(result.stderr, /Yarn projects are no longer supported/)
  })

  await it('requires the npm lockfile in the working directory', async (context) => {
    const directory = await mkdtemp(path.join(tmpdir(), 'npm-update-package-cli-'))
    context.after(async () => { await rm(directory, { recursive: true, force: true }) })
    const project = path.join(directory, 'project')
    await mkdir(project)
    await writeFile(path.join(directory, 'yarn.lock'), '')
    await writeFile(path.join(project, 'package.json'), JSON.stringify({ name: 'test-project', version: '1.0.0' }))

    const result = await execa(process.execPath, [
      ...cliArgs, '--github-token', 'test-token'
    ], { cwd: project, reject: false })

    assert.equal(result.exitCode, 1)
    assert.match(result.stderr, /A readable and writable package-lock\.json is required/)
  })

  await it('reports that a project with no dependencies is up to date', async (context) => {
    const directory = await mkdtemp(path.join(tmpdir(), 'npm-update-package-cli-'))
    context.after(async () => { await rm(directory, { recursive: true, force: true }) })
    await writeFile(path.join(directory, 'package.json'), JSON.stringify({ name: 'test-project', version: '1.0.0' }))
    await writeFile(path.join(directory, 'package-lock.json'), '{}')

    const { stdout } = await execa(process.execPath, [
      ...cliArgs, '--github-token', 'test-token'
    ], { cwd: directory })

    assert.match(stdout, /Start npm-update-package/)
    assert.match(stdout, /All packages are up-to-date\./)
    assert.match(stdout, /End npm-update-package/)
  })
})
