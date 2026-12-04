import assert from 'node:assert/strict'
import {
  describe,
  it,
  type TestContext
} from 'node:test'
import { GitRepository } from '../../../git/GitRepository.js'
import type { GitHub } from '../../GitHub.js'
import { AssigneesAdder } from './AssigneesAdder.js'

const assignees = ['alice', 'bob']
const request = { owner: 'example', repo: 'project', issueNumber: 1 }

const setup = ({ mock }: TestContext) => {
  const gitRepo = GitRepository.of('https://github.com/example/project')
  assert.ok(gitRepo)
  const addAssignees = mock.fn<GitHub['addAssignees']>()
  const github = { addAssignees } as unknown as GitHub
  return { adder: new AssigneesAdder({ github, gitRepo }), addAssignees }
}

await describe('AssigneesAdder', async () => {
  await it('sends all candidates when no sample size is given', async (context) => {
    const { adder, addAssignees } = setup(context)

    await adder.add({ issueNumber: 1, assignees })

    assert.deepEqual(addAssignees.mock.calls.map(call => call.arguments), [[{ ...request, assignees }]])
  })

  await it('sends only one candidate when the sample size is one', async (context) => {
    const { adder, addAssignees } = setup(context)

    await adder.add({ issueNumber: 1, assignees, size: 1 })

    assert.equal(addAssignees.mock.callCount(), 1)
    const [call] = addAssignees.mock.calls
    assert.ok(call)
    const [actual] = call.arguments
    assert.equal(actual.assignees.length, 1)
    const [candidate] = actual.assignees
    assert.ok(candidate)
    assert.ok(assignees.includes(candidate))
    assert.deepEqual(actual, { ...request, assignees: [candidate] })
  })
})
