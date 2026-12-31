import assert from 'node:assert'
import {
  describe,
  it
} from 'node:test'
import { each } from 'test-each'
import { LogLevel } from '../logger/LogLevel.js'
import { OutdatedPullRequestStrategy } from '../outdated-package-processor/OutdatedPullRequestStrategy.js'
import { DependencyType } from '../package-json/DependencyType.js'
import { isOptions } from './Options.js'
import type { Options } from './Options.js'

await describe('isOptions', async () => {
  await describe('returns whether value is Options', async () => {
    const options: Options = {
      alignTypes: true,
      labels: ['bot', 'dependencies'],
      dependencyTypes: [
        DependencyType.Dependencies,
        DependencyType.DevDependencies,
        DependencyType.PeerDependencies,
        DependencyType.OptionalDependencies
      ],
      draftPr: true,
      fetchChangeLogs: true,
      gitUserEmail: 'octocat@example.com',
      gitUserName: 'octocat',
      githubToken: 'test token',
      logLevel: LogLevel.Info,
      nodeVersionSource: 'engines',
      outdatedPrStrategy: OutdatedPullRequestStrategy.Replace,
      ignoreDeps: ['@npm-update-package/example'],
      prBodyNotes: 'test prBodyNotes',
      reviewers: ['npm-update-package-bot']
    }
    const inputs: Array<[value: unknown, expected: boolean]> = [
      [options, true],
      [{ ...options, outdatedPrStrategy: 'keep' }, true],
      [{ ...options, outdatedPrStrategy: 'replace' }, true],
      [{ ...options, outdatedPrStrategy: 'skip' }, true],
      [{ ...options, outdatedPrStrategy: 'create' }, false],
      [{ ...options, outdatedPrStrategy: 'recreate' }, false],
      [{ ...options, nodeVersionSource: 'package.json' }, false],
      [{ ...options, gitUserName: 'Alice Smith' }, true],
      [{ ...options, gitUserName: '' }, false],
      [{ ...options, gitUserName: ' \t' }, false],
      [{ ...options, gitUserEmail: '' }, false],
      [{ ...options, gitUserEmail: ' \t' }, false],
      [{ ...options, ignoreDeps: [] }, true],
      [{ ...options, ignoreDeps: ['eslint', ''] }, false],
      [{ ...options, ignoreDeps: ['  '] }, false],
      [{ ...options, labels: [] }, true],
      [{ ...options, labels: ['needs review'] }, true],
      [{ ...options, labels: [''] }, false],
      [{ ...options, labels: ['dependencies', ' \t'] }, false],
      [{ ...options, labels: [123] }, false],
      [{ ...options, githubToken: undefined }, false]
    ]
    each(inputs, ({ title }, [value, expected]) => {
      void it(title, () => {
        const actual = isOptions(value)

        assert.strictEqual(actual, expected)
      })
    })
  })
})
