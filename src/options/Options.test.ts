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
      additionalLabels: ['bot', 'dependencies'],
      commitMessage: 'test commitMessage',
      dependencyTypes: [
        DependencyType.Dependencies,
        DependencyType.DevDependencies,
        DependencyType.PeerDependencies,
        DependencyType.BundledDependencies,
        DependencyType.OptionalDependencies
      ],
      draftPr: true,
      fetchInterval: 1000,
      fetchReleaseNotes: true,
      gitUserEmail: 'octocat@example.com',
      gitUserName: 'octocat',
      githubToken: 'test githubToken',
      logLevel: LogLevel.Info,
      outdatedPrStrategy: OutdatedPullRequestStrategy.Recreate,
      prBodyGithubHost: 'github.test',
      prTitle: 'test prTitle',
      ignorePackages: ['@npm-update-package/example'],
      prBodyNotes: 'test prBodyNotes',
      reviewers: ['npm-update-package-bot']
    }
    const inputs: Array<[value: unknown, expected: boolean]> = [
      [options, true],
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
