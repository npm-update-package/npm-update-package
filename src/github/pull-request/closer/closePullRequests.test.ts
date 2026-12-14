import assert from 'node:assert/strict'
import { it } from 'node:test'
import type { GitHub, PullRequest } from '../../GitHub.js'
import { closePullRequests } from './closePullRequests.js'

await it('closes each pull request before deleting its branch', async ({ mock }) => {
  const events: string[] = []
  const closePullRequest = mock.fn<GitHub['closePullRequest']>(async ({ pullNumber }) => {
    events.push(`close ${pullNumber}`)
  })
  const deleteBranch = mock.fn<GitHub['deleteBranch']>(async ({ branch }) => {
    events.push(`delete ${branch}`)
  })
  const base = { repo: { owner: { login: 'octocat' }, name: 'example' } }
  const pullRequests = [
    { base, head: { ref: 'first' }, number: 1 },
    { base, head: { ref: 'second' }, number: 2 }
  ] as PullRequest[]

  await closePullRequests({ closePullRequest, deleteBranch }, pullRequests)

  assert.deepEqual(events, ['close 1', 'close 2', 'delete first', 'delete second'])
})
