import assert from 'node:assert/strict'
import {
  describe,
  it,
  type TestContext
} from 'node:test'
import { Terminal } from '../terminal/Terminal.js'
import { Git } from './Git.js'
import { GitTransaction } from './GitTransaction.js'

const branchName = 'test-update'
const files = ['package.json', 'package-lock.json']

const setup = ({ mock }: TestContext) => {
  const terminal = new Terminal()
  const run = mock.method(terminal, 'run', () => Promise.resolve(''))
  const git = new Git(terminal)
  const transaction = new GitTransaction({ git, branchName, files })
  return { git, run, transaction }
}

const create = ['git', 'checkout', '-b', branchName]
const rollback = [
  ['git', 'checkout', ...files],
  ['git', 'checkout', '-'],
  ['git', 'branch', '-D', branchName]
]

await describe('GitTransaction', async () => {
  await it('returns the operation result and rolls back the temporary branch', async (context) => {
    const { git, run, transaction } = setup(context)

    const result = await transaction.run(async (parameters) => {
      assert.deepEqual(run.mock.calls.map(call => call.arguments), [create])
      assert.deepEqual(parameters, { git, branchName, files })
      return 'operation result'
    })

    assert.equal(result, 'operation result')
    assert.deepEqual(run.mock.calls.map(call => call.arguments), [create, ...rollback])
  })

  await it('rolls back and propagates a rejected operation', async (context) => {
    const { run, transaction } = setup(context)
    const error = new Error('operation failed')

    await assert.rejects(transaction.run(async () => { throw error }), error)
    assert.deepEqual(run.mock.calls.map(call => call.arguments), [create, ...rollback])
  })

  await it('does not run the operation or roll back if branch creation fails', async (context) => {
    const { mock } = context
    const { run, transaction } = setup(context)
    const error = new Error('branch creation failed')
    run.mock.mockImplementation(async () => { throw error })
    const operation = mock.fn(async () => await undefined)

    await assert.rejects(transaction.run(operation), error)
    assert.equal(operation.mock.callCount(), 0)
    assert.deepEqual(run.mock.calls.map(call => call.arguments), [create])
  })
})
