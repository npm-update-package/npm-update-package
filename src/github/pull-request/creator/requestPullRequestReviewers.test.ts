import assert from 'node:assert/strict'
import {
  describe,
  it,
  type TestContext
} from 'node:test'
import { parseGitRepository } from '../../../git/parseGitRepository.js'
import type { GitHub } from '../../GitHub.js'
import { requestPullRequestReviewers } from './requestPullRequestReviewers.js'

const reviewers = ['alice', 'bob']
const request = { owner: 'example', repo: 'project', pullNumber: 1 }

const setup = ({ mock }: TestContext) => {
  const gitRepo = parseGitRepository('https://github.com/example/project')
  assert.ok(gitRepo)
  const requestReviewers = mock.fn<GitHub['requestReviewers']>()
  const github = { requestReviewers }
  return { github, gitRepo, requestReviewers }
}

await describe('requestPullRequestReviewers', async () => {
  await it('sends all candidates when no sample size is given', async (context) => {
    const { github, gitRepo, requestReviewers } = setup(context)

    await requestPullRequestReviewers(github, gitRepo, { pullNumber: 1, reviewers })

    assert.deepEqual(requestReviewers.mock.calls.map(call => call.arguments), [[{ ...request, reviewers }]])
  })

  await it('sends only one candidate when the sample size is one', async (context) => {
    const { github, gitRepo, requestReviewers } = setup(context)

    await requestPullRequestReviewers(github, gitRepo, { pullNumber: 1, reviewers, size: 1 })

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
