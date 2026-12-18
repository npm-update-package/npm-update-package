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

await it('createOptions parses explicit CLI values', async (context) => {
  const cwd = await mkdtemp(path.join(tmpdir(), 'npm-update-package-options-'))
  context.after(async () => { await rm(cwd, { recursive: true, force: true }) })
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
    '--reviewers',
    'alice',
    'bob',
    '--reviewers-sample-size',
    '1'
  ]

  const actual = await createOptions(cliOptions, argv, cwd)

  const expected: Options = {
    alignNodeTypes: true,
    alignTypes: true,
    additionalLabels: ['bot', 'dependencies'],
    assignees: ['alice', 'bob'],
    assigneesSampleSize: 1,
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
    nodeVersionSource: 'engines.node',
    outdatedPrStrategy: OutdatedPullRequestStrategy.Create,
    prBodyGithubHost: 'github.example',
    prBodyNotes: '**:warning: Please see diff and release notes before merging.**',
    reviewers: ['alice', 'bob'],
    reviewersSampleSize: 1
  }
  assert.deepStrictEqual(actual, expected)
})

await it('uses explicit CLI values before config values and defaults', async (context) => {
  const cwd = await mkdtemp(path.join(tmpdir(), 'npm-update-package-options-'))
  context.after(async () => { await rm(cwd, { recursive: true, force: true }) })
  await writeFile(path.join(cwd, 'npm-update-package.config.json'), JSON.stringify({
    alignTypes: true,
    draftPr: true,
    ignorePackages: ['from-config'],
    logLevel: 'debug',
    reviewers: ['from-config']
  }))

  const options = await createOptions(cliOptions, [
    'node', 'npm-update-package', '--github-token', 'TEST_TOKEN',
    '--align-node-types', 'false', '--align-types', 'false', '--draft-pr', 'false', '--ignore-packages', 'from-cli'
  ], cwd)

  assert.equal(options.alignNodeTypes, false)
  assert.equal(options.alignTypes, false)
  assert.equal(options.draftPr, false)
  assert.deepEqual(options.ignorePackages, ['from-cli'])
  assert.equal(options.logLevel, LogLevel.Debug)
  assert.deepEqual(options.reviewers, ['from-config'])
  assert.equal(options.fetchInterval, 1000)
  assert.equal(options.githubToken, 'TEST_TOKEN')
})

await it('allows the config to disable Node type alignment and the CLI to re-enable it', async context => {
  const cwd = await mkdtemp(path.join(tmpdir(), 'npm-update-package-options-'))
  context.after(async () => { await rm(cwd, { recursive: true, force: true }) })
  await writeFile(path.join(cwd, 'npm-update-package.config.json'), '{"alignNodeTypes":false,"nodeVersionSource":"volta.node"}')
  const argv = ['node', 'npm-update-package', '--github-token', 'TEST_TOKEN']
  const configured = await createOptions(cliOptions, argv, cwd)
  const overridden = await createOptions(cliOptions, [...argv, '--align-node-types', '--node-version-source', '.node-version'], cwd)
  assert.equal(configured.nodeVersionSource, 'volta.node')
  assert.equal(overridden.nodeVersionSource, '.node-version')
  assert.equal(configured.alignNodeTypes, false)
  assert.equal(overridden.alignNodeTypes, true)
})

await it('rejects a CLI override without a value when the option requires a string', async (context) => {
  const cwd = await mkdtemp(path.join(tmpdir(), 'npm-update-package-options-'))
  context.after(async () => { await rm(cwd, { recursive: true, force: true }) })
  await writeFile(path.join(cwd, 'npm-update-package.config.json'), '{"prBodyGithubHost":"github.test"}')

  await assert.rejects(createOptions(cliOptions, [
    'node', 'npm-update-package', '--github-token', 'TEST_TOKEN', '--pr-body-github-host'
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

await it('loads package rules from the configuration file and reports invalid rules', async (context) => {
  const cwd = await mkdtemp(path.join(tmpdir(), 'npm-update-package-options-'))
  context.after(async () => { await rm(cwd, { recursive: true, force: true }) })
  const config = path.join(cwd, 'npm-update-package.config.json')
  const argv = ['node', 'npm-update-package', '--github-token', 'TEST_TOKEN']
  const packageRules = [{ matchPackageNames: ['typescript'], allowedVersions: '<6' }]

  await writeFile(config, JSON.stringify({ packageRules }))
  const options = await createOptions(cliOptions, argv, cwd)
  assert.deepEqual(options.packageRules, packageRules)

  await writeFile(config, JSON.stringify({ packageRules: [{ matchPackageNames: ['@types/node'], allowedVersions: 'latest' }] }))
  await assert.rejects(createOptions(cliOptions, argv, cwd), /allowedVersions for @types\/node/)
})

await it('appends CLI package rules after file rules and validates the CLI input', async context => {
  const cwd = await mkdtemp(path.join(tmpdir(), 'npm-update-package-options-'))
  context.after(async () => { await rm(cwd, { recursive: true, force: true }) })
  const config = path.join(cwd, 'npm-update-package.config.json')
  const configuredRules = [{ matchPackageNames: ['typescript'], allowedVersions: '<6' }]
  const cliRules = [{ matchPackageNames: ['typescript'], allowedVersions: '<5.5.0' }]
  const argv = ['node', 'npm-update-package', '--github-token', 'TEST_TOKEN']
  await writeFile(config, JSON.stringify({ packageRules: configuredRules }))

  const fromCli = await createOptions(cliOptions, [...argv, `--package-rules=${JSON.stringify(cliRules)}`], cwd)
  const fromEmptyCli = await createOptions(cliOptions, [...argv, '--package-rules=[]'], cwd)
  assert.deepEqual(fromCli.packageRules, [...configuredRules, ...cliRules])
  assert.deepEqual(fromEmptyCli.packageRules, configuredRules)

  await assert.rejects(createOptions(cliOptions, [...argv, '--package-rules'], cwd), /packageRules must be an array/)
  await assert.rejects(createOptions(cliOptions, [...argv, '--package-rules=null'], cwd), /packageRules must be an array/)
  await assert.rejects(
    createOptions(cliOptions, [...argv, '--package-rules=[{"matchPackageNames":["typescript"],"allowedVersions":"latest"}]'], cwd),
    /Invalid packageRules\[0\]\.allowedVersions/
  )
})
