import assert from 'node:assert/strict'
import {
  describe,
  it,
  type TestContext
} from 'node:test'
import { parseGitRepository } from '../../../git/parseGitRepository.js'
import type { GitHub } from '../../GitHub.js'
import { addPullRequestAssignees } from './addPullRequestAssignees.js'

const assignees = ['alice', 'bob']
const request = { owner: 'example', repo: 'project', issueNumber: 1 }

const setup = ({ mock }: TestContext) => {
  const gitRepo = parseGitRepository('https://github.com/example/project')
  assert.ok(gitRepo)
  const addAssignees = mock.fn<GitHub['addAssignees']>()
  const github = { addAssignees }
  return { github, gitRepo, addAssignees }
}

await describe('addPullRequestAssignees', async () => {
  await it('sends all candidates when no sample size is given', async (context) => {
    const { github, gitRepo, addAssignees } = setup(context)

    await addPullRequestAssignees(github, gitRepo, { issueNumber: 1, assignees })

    assert.deepEqual(addAssignees.mock.calls.map(call => call.arguments), [[{ ...request, assignees }]])
  })

  await it('sends only one candidate when the sample size is one', async (context) => {
    const { github, gitRepo, addAssignees } = setup(context)

    await addPullRequestAssignees(github, gitRepo, { issueNumber: 1, assignees, size: 1 })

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
