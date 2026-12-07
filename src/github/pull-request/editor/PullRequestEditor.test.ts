import assert from 'node:assert'
import {
  describe,
  it
} from 'node:test'
import type { GitRepository } from '../../../git/GitRepository.js'
import type {
  GitHub,
  PullRequest
} from '../../GitHub.js'
import { PullRequestEditor } from './PullRequestEditor.js'

await describe('PullRequestEditor', async () => {
  await it('waits for the pushed head and edits only a pull request that still matches the snapshot', async ({ mock }) => {
    const pullRequest = {
      number: 42,
      state: 'open',
      head: { ref: 'npm-update-package/example/v1.x', sha: 'old-head' },
      base: { ref: 'main' },
      title: 'Old title',
      body: 'Old body',
      labels: [{ name: 'npm-update-package' }]
    } as unknown as PullRequest
    const fresh = { ...pullRequest, head: { ...pullRequest.head, sha: 'new-head' } }
    const fetchPullRequest = mock.fn<GitHub['fetchPullRequest']>(async () => fresh as Awaited<ReturnType<GitHub['fetchPullRequest']>>)
    fetchPullRequest.mock.mockImplementationOnce(async () => pullRequest as Awaited<ReturnType<GitHub['fetchPullRequest']>>)
    const updatePullRequest = mock.fn<GitHub['updatePullRequest']>(async () => {})
    const editor = new PullRequestEditor({
      github: { fetchPullRequest, updatePullRequest } as unknown as GitHub,
      gitRepo: { owner: 'example', name: 'project' } as GitRepository
    })
    const details = { title: 'New title', body: 'New body' }

    await editor.update(pullRequest, 'new-head', details)
    assert.equal(fetchPullRequest.mock.callCount(), 2)
    assert.deepEqual(updatePullRequest.mock.calls[0]?.arguments, [
      { owner: 'example', repo: 'project', pullNumber: 42, ...details }
    ])

    await assert.rejects(editor.update(pullRequest, 'unexpected-head', details), /changed before/)
    assert.equal(fetchPullRequest.mock.callCount(), 3)

    const edited = { ...pullRequest, title: 'Edited by a reviewer' }
    fetchPullRequest.mock.mockImplementationOnce(async () => edited as Awaited<ReturnType<GitHub['fetchPullRequest']>>)
    await assert.rejects(editor.update(pullRequest, 'new-head', details), /changed before/)
    assert.equal(fetchPullRequest.mock.callCount(), 4)

    fetchPullRequest.mock.mockImplementation(async () => pullRequest as Awaited<ReturnType<GitHub['fetchPullRequest']>>)
    await assert.rejects(editor.update(pullRequest, 'new-head', details), /changed before/)
    assert.equal(fetchPullRequest.mock.callCount(), 9)
    assert.equal(updatePullRequest.mock.callCount(), 1)
  })
})
