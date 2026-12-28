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

  await closePullRequests({ closePullRequest, deleteBranch }, pullRequests, pullRequests)

  assert.deepEqual(events, ['close 1', 'close 2', 'delete first', 'delete second'])
})

await it('keeps a branch used as another PR’s base but ignores a same-named branch in a fork', async ({ mock }) => {
  const closePullRequest = mock.fn<GitHub['closePullRequest']>()
  const deleteBranch = mock.fn<GitHub['deleteBranch']>()
  const repo = { id: 1, owner: { login: 'octocat' }, name: 'example' }
  const base = { repo, ref: 'main' }
  const outdated = [
    { number: 1, base, head: { repo, ref: 'first' } },
    { number: 2, base, head: { repo, ref: 'second' } }
  ] as PullRequest[]
  const open = [
    ...outdated,
    { number: 3, base: { repo, ref: 'first' }, head: { repo, ref: 'stacked' } },
    { number: 4, base, head: { repo: { id: 2 }, ref: 'second' } }
  ] as PullRequest[]

  await closePullRequests({ closePullRequest, deleteBranch }, outdated, open)

  assert.deepEqual(closePullRequest.mock.calls.map(call => call.arguments[0].pullNumber), [1, 2])
  assert.deepEqual(deleteBranch.mock.calls.map(call => call.arguments[0].branch), ['second'])
})
