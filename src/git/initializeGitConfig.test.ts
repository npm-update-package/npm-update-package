import assert from 'node:assert'
import {
  afterEach,
  describe,
  it,
  mock
} from 'node:test'
import type { Git } from './Git.js'
import { initializeGitConfig } from './initializeGitConfig.js'

await describe('initializeGitConfig', async () => {
  const setConfigMock = mock.fn<Git['setConfig']>()
  const git = {
    setConfig: setConfigMock
  }

  afterEach(() => {
    setConfigMock.mock.resetCalls()
  })

  await it('sets git user name if options.gitUserName exists', async () => {
    const options = {
      gitUserName: 'octocat'
    }

    await initializeGitConfig(git, options)

    assert.strictEqual(setConfigMock.mock.callCount(), 1)
    assert.deepStrictEqual(setConfigMock.mock.calls.map(call => call.arguments), [
      ['user.name', options.gitUserName]
    ])
  })

  await it('sets git user email if options.gitUserEmail exists', async () => {
    const options = {
      gitUserEmail: 'octocat@example.com'
    }

    await initializeGitConfig(git, options)

    assert.strictEqual(setConfigMock.mock.callCount(), 1)
    assert.deepStrictEqual(setConfigMock.mock.calls.map(call => call.arguments), [
      ['user.email', options.gitUserEmail]
    ])
  })
})
