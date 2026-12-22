import assert from 'node:assert/strict'
import {
  describe,
  it,
  type TestContext
} from 'node:test'
import { RequestError } from '@octokit/request-error'
import { parseGitRepository } from '../../../git/parseGitRepository.js'
import { logger } from '../../../logger/logger.js'
import type { GitHub } from '../../GitHub.js'
import { ensureLabel } from './ensureLabel.js'

const label = { name: 'npm-update-package', description: 'Package updates', color: 'A00F21' }
const repository = { owner: 'example', repo: 'project' }

const missingLabel = (): Promise<never> => Promise.reject(new RequestError('Not found', 404, {
  request: { method: 'GET', url: 'https://api.github.com/label', headers: {} }
}))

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

  await it('creates the label without warnings when GitHub returns 404', async (context) => {
    const { github, gitRepo, fetchLabel, createLabel } = setup(context)
    const warn = context.mock.method(logger, 'warn')
    fetchLabel.mock.mockImplementation(missingLabel)

    await ensureLabel(github, gitRepo, label)

    assert.deepEqual(createLabel.mock.calls.map(call => call.arguments), [[{ ...repository, ...label }]])
    assert.equal(warn.mock.callCount(), 0)
  })

  await it('warns when creating a missing label fails', async (context) => {
    const { github, gitRepo, fetchLabel, createLabel } = setup(context)
    const warn = context.mock.method(logger, 'warn')
    fetchLabel.mock.mockImplementation(missingLabel)
    createLabel.mock.mockImplementation(async () => { throw new Error('Permission denied') })

    await ensureLabel(github, gitRepo, label)

    assert.deepEqual(warn.mock.calls.map(call => call.arguments[0]), [
      'Could not create label npm-update-package for example/project. Permission denied'
    ])
  })

  await it('warns about an unexpected fetch error without creating a label', async (context) => {
    const { github, gitRepo, fetchLabel, createLabel } = setup(context)
    const warn = context.mock.method(logger, 'warn')
    fetchLabel.mock.mockImplementation(() => Promise.reject(new Error('request failed')))

    await ensureLabel(github, gitRepo, label)

    assert.deepEqual(warn.mock.calls.map(call => call.arguments[0]), [
      'Could not check label npm-update-package for example/project. request failed'
    ])
    assert.equal(createLabel.mock.callCount(), 0)
  })
})
