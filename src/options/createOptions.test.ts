import assert from 'node:assert/strict'
import {
  mkdtemp,
  rm,
  writeFile
} from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { it } from 'node:test'
import { LogLevel } from '../logger/LogLevel.js'
import { OutdatedPullRequestStrategy } from '../outdated-package-processor/OutdatedPullRequestStrategy.js'
import { DependencyType } from '../package-json/DependencyType.js'
import { cliOptions } from './cliOptions.js'
import { createOptions } from './createOptions.js'
import type { Options } from './Options.js'

await it('createOptions parses explicit CLI values', async () => {
  const argv = [
    'node',
    'npm-update-package',
    '--additional-labels',
    'bot',
    'dependencies',
    '--assignees',
    'alice',
    'bob',
    '--assignees-sample-size',
    '1',
    '--commit-message',
    'chore({{{dependencyType}}}): {{{level}}} update {{{packageName}}} from {{{currentVersion}}} to v{{{newVersion}}}',
    '--dependency-types',
    'dependencies',
    'devDependencies',
    '--draft-pr',
    'true',
    '--fetch-interval',
    '2000',
    '--fetch-release-notes',
    'false',
    '--git-user-email',
    'alice@example.com',
    '--git-user-name',
    'alice',
    '--github-token',
    'TEST_TOKEN',
    '--ignore-packages',
    '@types/jest',
    'jest',
    '--log-level',
    'debug',
    '--outdated-pr-strategy',
    'create',
    '--pr-body-github-host',
    'github.example',
    '--pr-body-notes',
    '**:warning: Please see diff and release notes before merging.**',
    '--pr-title',
    'chore({{{dependencyType}}}): {{{level}}} update {{{packageName}}} from {{{currentVersion}}} to v{{{newVersion}}}',
    '--reviewers',
    'alice',
    'bob',
    '--reviewers-sample-size',
    '1'
  ]

  const actual = await createOptions(cliOptions, argv)

  const expected: Options = {
    additionalLabels: ['bot', 'dependencies'],
    assignees: ['alice', 'bob'],
    assigneesSampleSize: 1,
    commitMessage: 'chore({{{dependencyType}}}): {{{level}}} update {{{packageName}}} from {{{currentVersion}}} to v{{{newVersion}}}',
    dependencyTypes: [
      DependencyType.Dependencies,
      DependencyType.DevDependencies
    ],
    draftPr: true,
    fetchInterval: 2000,
    fetchReleaseNotes: false,
    gitUserEmail: 'alice@example.com',
    gitUserName: 'alice',
    githubToken: 'TEST_TOKEN',
    ignorePackages: ['@types/jest', 'jest'],
    logLevel: LogLevel.Debug,
    outdatedPrStrategy: OutdatedPullRequestStrategy.Create,
    prBodyGithubHost: 'github.example',
    prBodyNotes: '**:warning: Please see diff and release notes before merging.**',
    prTitle: 'chore({{{dependencyType}}}): {{{level}}} update {{{packageName}}} from {{{currentVersion}}} to v{{{newVersion}}}',
    reviewers: ['alice', 'bob'],
    reviewersSampleSize: 1
  }
  assert.deepStrictEqual(actual, expected)
})

await it('uses explicit CLI values before config values and defaults', async (context) => {
  const cwd = await mkdtemp(path.join(tmpdir(), 'npm-update-package-options-'))
  context.after(async () => { await rm(cwd, { recursive: true, force: true }) })
  await writeFile(path.join(cwd, 'npm-update-package.config.json'), JSON.stringify({
    draftPr: true,
    ignorePackages: ['from-config'],
    logLevel: 'debug',
    reviewers: ['from-config']
  }))

  const options = await createOptions(cliOptions, [
    'node', 'npm-update-package', '--github-token', 'TEST_TOKEN',
    '--draft-pr', 'false', '--ignore-packages', 'from-cli'
  ], cwd)

  assert.equal(options.draftPr, false)
  assert.deepEqual(options.ignorePackages, ['from-cli'])
  assert.equal(options.logLevel, LogLevel.Debug)
  assert.deepEqual(options.reviewers, ['from-config'])
  assert.equal(options.fetchInterval, 1000)
  assert.equal(options.githubToken, 'TEST_TOKEN')
})

await it('rejects a CLI override without a value when the option requires a string', async (context) => {
  const cwd = await mkdtemp(path.join(tmpdir(), 'npm-update-package-options-'))
  context.after(async () => { await rm(cwd, { recursive: true, force: true }) })
  await writeFile(path.join(cwd, 'npm-update-package.config.json'), '{"commitMessage":"From config"}')

  await assert.rejects(createOptions(cliOptions, [
    'node', 'npm-update-package', '--github-token', 'TEST_TOKEN', '--commit-message'
  ], cwd), { message: 'Failed to parse command-line options.' })
})

await it('uses defaults for undefined config values and preserves explicitly set values', async (context) => {
  const cwd = await mkdtemp(path.join(tmpdir(), 'npm-update-package-options-'))
  context.after(async () => { await rm(cwd, { recursive: true, force: true }) })
  await writeFile(path.join(cwd, 'npm-update-package.config.mjs'), `
    export default {
      fetchInterval: undefined,
      logLevel: undefined,
      fetchReleaseNotes: false,
      reviewers: [],
      reviewersSampleSize: 0
    }
  `)

  const options = await createOptions(cliOptions, [
    'node', 'npm-update-package', '--github-token', 'TEST_TOKEN'
  ], cwd)

  assert.equal(options.fetchInterval, 1000)
  assert.equal(options.logLevel, LogLevel.Info)
  assert.equal(options.fetchReleaseNotes, false)
  assert.deepEqual(options.reviewers, [])
  assert.equal(options.reviewersSampleSize, 0)
})

await it('appends CLI package rules to the configured rules and validates both sources', async (context) => {
  const cwd = await mkdtemp(path.join(tmpdir(), 'npm-update-package-options-'))
  context.after(async () => { await rm(cwd, { recursive: true, force: true }) })
  const config = path.join(cwd, 'npm-update-package.config.json')
  const configuredRules = [{ matchPackageNames: ['typescript'], allowedVersions: '<6' }]
  await writeFile(config, JSON.stringify({ packageRules: configuredRules }))
  const argv = ['node', 'npm-update-package', '--github-token', 'TEST_TOKEN']
  const cliRules = [{ matchPackageNames: ['@types/node'], allowedVersions: '^22' }]

  const fromConfig = await createOptions(cliOptions, argv, cwd)
  const fromCli = await createOptions(cliOptions, [...argv, `--package-rules=${JSON.stringify(cliRules)}`], cwd)
  const fromEmptyCli = await createOptions(cliOptions, [...argv, '--package-rules=[]'], cwd)
  assert.deepEqual(fromConfig.packageRules, configuredRules)
  assert.deepEqual(fromCli.packageRules, [...configuredRules, ...cliRules])
  assert.deepEqual(fromEmptyCli.packageRules, configuredRules)

  await assert.rejects(createOptions(cliOptions, [...argv, '--package-rules=null'], cwd), /packageRules must be an array/)
  await assert.rejects(createOptions(cliOptions, [...argv, '--package-rules=[null]'], cwd), /packageRules\[0\] must be an object/)
  await assert.rejects(createOptions(cliOptions, [...argv, '--package-rules=[{}]'], cwd), /matchPackageNames must contain/)
  await assert.rejects(createOptions(cliOptions, [...argv, '--package-rules=[{"groupName":"future"}]'], cwd), /Unknown options.*groupName/)

  const invalidPatterns = [
    { matchPackageNames: [], allowedVersions: '1.2.3' },
    { matchPackageNames: [' '], allowedVersions: '1.2.3' },
    { matchPackageNames: ['*', '!typescript'], allowedVersions: '1.2.3' },
    { matchPackageNames: ['/[/'], allowedVersions: '1.2.3' }
  ]
  for (const rule of invalidPatterns) {
    await assert.rejects(createOptions(cliOptions, [...argv, '--package-rules', JSON.stringify([rule])], cwd), /matchPackageNames must contain/)
  }
  await assert.rejects(createOptions(cliOptions, [...argv, '--package-rules=[{"matchPackageNames":["typescript"]}]'], cwd), /Invalid.*allowedVersions/)
  await assert.rejects(createOptions(cliOptions, [...argv, '--package-rules=[{"matchPackageNames":["typescript"],"allowedVersions":" "}]'], cwd), /Invalid.*allowedVersions/)

  const invalidRules = [{ matchPackageNames: ['@types/node'], allowedVersions: 'latest' }]
  await assert.rejects(createOptions(cliOptions, [...argv, '--package-rules', JSON.stringify(invalidRules)], cwd), /allowedVersions for @types\/node/)
  await writeFile(config, JSON.stringify({ packageRules: invalidRules }))
  await assert.rejects(createOptions(cliOptions, argv, cwd), /allowedVersions for @types\/node/)
})
