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
      alignNodeTypes: false,
      alignTypes: true,
      labels: ['bot', 'dependencies'],
      dependencyTypes: [
        DependencyType.Dependencies,
        DependencyType.DevDependencies,
        DependencyType.PeerDependencies,
        DependencyType.BundledDependencies,
        DependencyType.OptionalDependencies
      ],
      draftPr: true,
      fetchChangeLogs: true,
      gitUserEmail: 'octocat@example.com',
      gitUserName: 'octocat',
      token: 'test token',
      logLevel: LogLevel.Info,
      nodeVersionSource: 'engines',
      outdatedPrStrategy: OutdatedPullRequestStrategy.Replace,
      prBodyGithubHost: 'github.test',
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
      [{ ...options, labels: [] }, true],
      [{ ...options, labels: [123] }, false],
      [{ ...options, token: undefined }, false]
    ]
    each(inputs, ({ title }, [value, expected]) => {
      void it(title, () => {
        const actual = isOptions(value)

        assert.strictEqual(actual, expected)
      })
    })
  })
})
