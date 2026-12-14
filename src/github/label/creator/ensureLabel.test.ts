import assert from 'node:assert/strict'
import {
  describe,
  it,
  type TestContext
} from 'node:test'
import { RequestError } from '@octokit/request-error'
import { parseGitRepository } from '../../../git/parseGitRepository.js'
import type { GitHub } from '../../GitHub.js'
import { ensureLabel } from './ensureLabel.js'

const label = { name: 'npm-update-package', description: 'Package updates', color: 'A00F21' }
const repository = { owner: 'example', repo: 'project' }

const setup = ({ mock }: TestContext) => {
  const gitRepo = parseGitRepository('https://github.com/example/project')
  assert.ok(gitRepo)
  const fetchLabel = mock.fn<GitHub['fetchLabel']>()
  const createLabel = mock.fn<GitHub['createLabel']>()
  const github = { fetchLabel, createLabel }
  return { github, gitRepo, fetchLabel, createLabel }
}

await describe('ensureLabel', async () => {
  await it('preserves an existing label', async (context) => {
    const { github, gitRepo, fetchLabel, createLabel } = setup(context)
    fetchLabel.mock.mockImplementation(async () => ({ ...label, id: 1, node_id: 'node', url: 'https://api.github.com/label', default: false }))

    await ensureLabel(github, gitRepo, label)

    assert.deepEqual(fetchLabel.mock.calls.map(call => call.arguments), [[{ ...repository, name: label.name }]])
    assert.equal(createLabel.mock.callCount(), 0)
  })

  await it('creates the label when GitHub returns 404', async (context) => {
    const { github, gitRepo, fetchLabel, createLabel } = setup(context)
    fetchLabel.mock.mockImplementation(() => Promise.reject(new RequestError('Not found', 404, {
      request: { method: 'GET', url: 'https://api.github.com/label', headers: {} }
    })))

    await ensureLabel(github, gitRepo, label)

    assert.deepEqual(createLabel.mock.calls.map(call => call.arguments), [[{ ...repository, ...label }]])
  })

  await it('propagates an unexpected fetch error without creating a label', async (context) => {
    const { github, gitRepo, fetchLabel, createLabel } = setup(context)
    const error = new Error('request failed')
    fetchLabel.mock.mockImplementation(() => Promise.reject(error))

    await assert.rejects(ensureLabel(github, gitRepo, label), error)
    assert.equal(createLabel.mock.callCount(), 0)
  })
})
