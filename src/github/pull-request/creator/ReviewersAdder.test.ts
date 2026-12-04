import assert from 'node:assert/strict'
import {
  describe,
  it,
  type TestContext
} from 'node:test'
import { GitRepository } from '../../../git/GitRepository.js'
import type { GitHub } from '../../GitHub.js'
import { ReviewersAdder } from './ReviewersAdder.js'

const reviewers = ['alice', 'bob']
const request = { owner: 'example', repo: 'project', pullNumber: 1 }

const setup = ({ mock }: TestContext) => {
  const gitRepo = GitRepository.of('https://github.com/example/project')
  assert.ok(gitRepo)
  const requestReviewers = mock.fn<GitHub['requestReviewers']>()
  const github = { requestReviewers } as unknown as GitHub
  return { adder: new ReviewersAdder({ github, gitRepo }), requestReviewers }
}

await describe('ReviewersAdder', async () => {
  await it('sends all candidates when no sample size is given', async (context) => {
    const { adder, requestReviewers } = setup(context)

    await adder.add({ pullNumber: 1, reviewers })

    assert.deepEqual(requestReviewers.mock.calls.map(call => call.arguments), [[{ ...request, reviewers }]])
  })

  await it('sends only one candidate when the sample size is one', async (context) => {
    const { adder, requestReviewers } = setup(context)

    await adder.add({ pullNumber: 1, reviewers, size: 1 })

    assert.equal(requestReviewers.mock.callCount(), 1)
    const [call] = requestReviewers.mock.calls
    assert.ok(call)
    const [actual] = call.arguments
    assert.equal(actual.reviewers.length, 1)
    const [candidate] = actual.reviewers
    assert.ok(candidate)
    assert.ok(reviewers.includes(candidate))
    assert.deepEqual(actual, { ...request, reviewers: [candidate] })
  })
})
