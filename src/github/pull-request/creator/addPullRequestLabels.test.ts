import assert from 'node:assert'
import {
  afterEach,
  describe,
  it,
  mock
} from 'node:test'
import type { GitHub } from '../../GitHub.js'
import { addPullRequestLabels } from './addPullRequestLabels.js'

await describe('addPullRequestLabels', async () => {
  await describe('add', async () => {
    const addLabelsMock = mock.fn<GitHub['addLabels']>()
    const github = {
      addLabels: addLabelsMock
    }
    const gitRepo = {
      owner: 'npm-update-package',
      name: 'example'
    }
    const issueNumber = 1

    afterEach(() => {
      addLabelsMock.mock.resetCalls()
    })

    await it('adds `npm-update-package` and additional labels if additionalLabels option exists', async () => {
      await addPullRequestLabels(github, gitRepo, issueNumber, ['bot', 'dependencies'])

      assert.strictEqual(addLabelsMock.mock.callCount(), 1)
      assert.deepStrictEqual(addLabelsMock.mock.calls.map(call => call.arguments), [
        [
          {
            owner: gitRepo.owner,
            repo: gitRepo.name,
            issueNumber,
            labels: ['npm-update-package', 'bot', 'dependencies']
          }
        ]
      ])
    })

    await it('adds only `npm-update-package` label if additionalLabels option does not exist', async () => {
      await addPullRequestLabels(github, gitRepo, issueNumber)

      assert.strictEqual(addLabelsMock.mock.callCount(), 1)
      assert.deepStrictEqual(addLabelsMock.mock.calls.map(call => call.arguments), [
        [
          {
            owner: gitRepo.owner,
            repo: gitRepo.name,
            issueNumber,
            labels: ['npm-update-package']
          }
        ]
      ])
    })
  })
})
