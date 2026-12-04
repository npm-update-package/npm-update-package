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

  await it('reports that a project with no dependencies is up to date', async (context) => {
    const directory = await mkdtemp(path.join(tmpdir(), 'npm-update-package-cli-'))
    context.after(async () => { await rm(directory, { recursive: true, force: true }) })
    await writeFile(path.join(directory, 'package.json'), JSON.stringify({ name: 'test-project', version: '1.0.0' }))

    const { stdout } = await execa(process.execPath, [
      ...cliArgs, '--github-token', 'test-token', '--package-manager', 'npm'
    ], { cwd: directory })

    assert.match(stdout, /Start npm-update-package/)
    assert.match(stdout, /All packages are up-to-date\./)
    assert.match(stdout, /End npm-update-package/)
  })
})
