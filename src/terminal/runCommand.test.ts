import assert from 'node:assert/strict'
import process from 'node:process'
import {
  describe,
  it
} from 'node:test'
import { runCommand } from './runCommand.js'

await describe('runCommand', async () => {
  await it('returns stdout and passes arguments without shell expansion', async () => {
    const argument = 'an argument with spaces and $HOME'
    const stdout = await runCommand(process.execPath, '-e', 'process.stdout.write(process.argv[1])', argument)

    assert.equal(stdout, argument)
  })

  await it('rejects when the child process exits with a nonzero status', async () => {
    await assert.rejects(runCommand(process.execPath, '-e', 'process.exit(7)'), { exitCode: 7 })
  })
})
