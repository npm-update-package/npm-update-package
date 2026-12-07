import assert from 'node:assert/strict'
import {
  describe,
  it
} from 'node:test'
import type { OutdatedPackage } from './core/OutdatedPackage.js'
import { OutdatedPackagesProcessor } from './core/OutdatedPackagesProcessor.js'
import {
  GitHub,
  type Label,
  type Repository
} from './github/GitHub.js'
import { logger } from './logger/logger.js'
import { LogLevel } from './logger/LogLevel.js'
import { main } from './main.js'
import { NpmCheckUpdates } from './npm-check-updates/NpmCheckUpdates.js'
import type { Options } from './options/Options.js'
import { OutdatedPullRequestStrategy } from './outdated-package-processor/OutdatedPullRequestStrategy.js'
import { DependencyType } from './package-json/DependencyType.js'
import { SemVer } from './semver/SemVer.js'
import { SemVerLevel } from './semver/SemVerLevel.js'
import { Terminal } from './terminal/Terminal.js'

const options: Options = {
  commitMessage: 'Update {{{packageName}}}',
  dependencyTypes: [DependencyType.Dependencies],
  draftPr: false,
  fetchInterval: 0,
  fetchReleaseNotes: false,
  githubToken: 'test-token-to-redact',
  gitUserEmail: 'bot@example.com',
  gitUserName: 'example-bot',
  logLevel: LogLevel.Info,
  outdatedPrStrategy: OutdatedPullRequestStrategy.Recreate,
  prBodyGithubHost: 'github.com',
  prTitle: 'Update {{{packageName}}}'
}

const examplePackage: OutdatedPackage = {
  name: 'example',
  currentVersion: SemVer.of('1.0.0'),
  newVersion: SemVer.of('2.0.0'),
  level: SemVerLevel.Major,
  dependencyType: DependencyType.Dependencies
}

await describe('main', async () => {
  await it('redacts the token and exits without using Git when all packages are current', async ({ mock }) => {
    mock.method(NpmCheckUpdates.prototype, 'check', async () => [])
    const terminal = mock.method(Terminal.prototype, 'run', async () => { throw new Error('unexpected command') })
    const info = mock.method(logger, 'info')
    const debug = mock.method(logger, 'debug')

    await main(options)

    assert.equal(terminal.mock.callCount(), 0)
    assert.deepEqual(info.mock.calls.map(call => call.arguments), [['All packages are up-to-date.']])
    const debugOutput = JSON.stringify(debug.mock.calls.map(call => call.arguments))
    assert.match(debugOutput, /\*\*\*/)
    assert.ok(!debugOutput.includes(options.githubToken))
  })

  await it('logs an empty token as an empty string', async ({ mock }) => {
    mock.method(NpmCheckUpdates.prototype, 'check', async () => [])
    const debug = mock.method(logger, 'debug')
    const optionsWithoutToken = { ...options, githubToken: '' }

    await main(optionsWithoutToken)

    assert.equal(debug.mock.calls[0]?.arguments[0], `options=${JSON.stringify(optionsWithoutToken)}`)
  })

  await it('stops when the Git remote cannot be parsed', async ({ mock }) => {
    mock.method(NpmCheckUpdates.prototype, 'check', async () => [examplePackage])
    mock.method(Terminal.prototype, 'run', () => Promise.resolve('invalid remote'))
    const fetchRepository = mock.method(GitHub.prototype, 'fetchRepository', async () => { throw new Error('unexpected API call') })

    await assert.rejects(main(options), /Failed to parse remote url\. URL=invalid remote/)
    assert.equal(fetchRepository.mock.callCount(), 0)
  })

  await it('configures Git, processes updates, and reports created, skipped, failed, and ignored packages', async ({ mock }) => {
    const created = { ...examplePackage, name: 'created-package' }
    const skipped = { ...examplePackage, name: 'skipped-package' }
    const failed = { ...examplePackage, name: 'failed-package' }
    mock.method(NpmCheckUpdates.prototype, 'check', async () => [created, skipped, failed])
    const terminal = mock.method(Terminal.prototype, 'run', async (_command: string, subcommand: string) => {
      return subcommand === 'remote' ? 'https://github.com/example/project.git' : ''
    })
    const fetchRepository = mock.method(GitHub.prototype, 'fetchRepository', async () => ({
      default_branch: 'main'
    } as Repository))
    const fetchBranches = mock.method(GitHub.prototype, 'fetchBranches', async () => [])
    const fetchPullRequests = mock.method(GitHub.prototype, 'fetchPullRequests', async () => [])
    mock.method(GitHub.prototype, 'fetchLabel', async () => ({ name: 'npm-update-package' } as Label))
    const processUpdates = mock.method(OutdatedPackagesProcessor.prototype, 'process', async () => [
      { status: 'created', outdatedPackage: created },
      { status: 'skipped', outdatedPackage: skipped },
      { status: 'failed', outdatedPackage: failed, error: new Error('update failed') }
    ])
    const info = mock.method(logger, 'info')

    await main({ ...options, ignorePackages: ['ignored-package'] })

    const repository = { owner: 'example', repo: 'project' }
    assert.deepEqual(fetchRepository.mock.calls.map(call => call.arguments), [[repository]])
    assert.deepEqual(fetchBranches.mock.calls.map(call => call.arguments), [[repository]])
    assert.deepEqual(fetchPullRequests.mock.calls.map(call => call.arguments), [[repository]])
    assert.deepEqual(terminal.mock.calls.map(call => call.arguments), [
      ['git', 'remote', 'get-url', '--push', 'origin'],
      ['git', 'config', 'user.name', options.gitUserName],
      ['git', 'config', 'user.email', options.gitUserEmail]
    ])
    assert.deepEqual(processUpdates.mock.calls.map(call => call.arguments), [[[created, skipped, failed]]])
    assert.deepEqual(info.mock.calls.slice(-2).map(call => call.arguments), [
      [`Processed 3 packages:
- 1 packages: created (created-package)
- 1 packages: skipped: (skipped-package)
- 1 packages: failed: (failed-package)`],
      ['Ignored 1 packages: ignored-package']
    ])

    processUpdates.mock.mockImplementation(async () => [{ status: 'updated', outdatedPackage: examplePackage }])
    await main({ ...options, outdatedPrStrategy: OutdatedPullRequestStrategy.Update })
    assert.match(String(info.mock.calls.at(-1)?.arguments[0]), /1 packages: updated \(example\)/)
  })
})
