import assert from 'node:assert/strict'
import process from 'node:process'
import {
  describe,
  it
} from 'node:test'
import { Terminal } from './Terminal.js'

await describe('Terminal', async () => {
  const terminal = new Terminal()

  await it('returns stdout and passes arguments without shell expansion', async () => {
    const argument = 'an argument with spaces and $HOME'
    const stdout = await terminal.run(process.execPath, '-e', 'process.stdout.write(process.argv[1])', argument)

    assert.equal(stdout, argument)
  })

  await it('rejects when the child process exits with a nonzero status', async () => {
    await assert.rejects(terminal.run(process.execPath, '-e', 'process.exit(7)'), { exitCode: 7 })
  })
})
