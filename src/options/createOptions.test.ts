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
    '--labels',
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
    '--fetch-change-logs',
    'false',
    '--git-user-email',
    'alice@example.com',
    '--git-user-name',
    'alice',
    '--github-token',
    'TEST_TOKEN',
    '--ignore-deps',
    '@types/jest',
    'jest',
    '--log-level',
    'debug',
    '--outdated-pr-strategy',
    'keep',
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
    alignTypes: true,
    labels: ['bot', 'dependencies'],
    assignees: ['alice', 'bob'],
    assigneesSampleSize: 1,
    dependencyTypes: [
      DependencyType.Dependencies,
      DependencyType.DevDependencies
    ],
    draftPr: true,
    fetchChangeLogs: false,
    gitUserEmail: 'alice@example.com',
    gitUserName: 'alice',
    githubToken: 'TEST_TOKEN',
    ignoreDeps: ['@types/jest', 'jest'],
    logLevel: LogLevel.Debug,
    nodeVersionSource: 'engines',
    outdatedPrStrategy: OutdatedPullRequestStrategy.Keep,
    prBodyNotes: '**:warning: Please see diff and release notes before merging.**',
    reviewers: ['alice', 'bob'],
    reviewersSampleSize: 1
  }
  assert.deepStrictEqual(actual, expected)
})

await it('accepts either Git identity override on its own and rejects blank values', async context => {
  const cwd = await mkdtemp(path.join(tmpdir(), 'npm-update-package-options-'))
  context.after(async () => { await rm(cwd, { recursive: true, force: true }) })
  const file = path.join(cwd, 'npm-update-package.config.json')
  const argv = ['node', 'npm-update-package', '--github-token', 'TEST_TOKEN']

  const named = await createOptions(cliOptions, [...argv, '--git-user-name', 'Alice Smith'], cwd)
  assert.equal(named.gitUserName, 'Alice Smith')
  assert.equal(named.gitUserEmail, undefined)

  await writeFile(file, JSON.stringify({ gitUserEmail: 'alice@example.com' }))
  const configured = await createOptions(cliOptions, argv, cwd)
  assert.equal(configured.gitUserEmail, 'alice@example.com')
  assert.equal(configured.gitUserName, undefined)

  for (const value of ['', ' \t']) {
    await assert.rejects(createOptions(cliOptions, [...argv, '--git-user-name', value], cwd), /Failed to parse command-line options/)
    await assert.rejects(createOptions(cliOptions, [...argv, '--git-user-email', value], cwd), /Failed to parse command-line options/)
  }
  for (const value of ['', ' \t']) {
    await writeFile(file, JSON.stringify({ gitUserName: value }))
    await assert.rejects(createOptions(cliOptions, argv, cwd), /Invalid configuration options: gitUserName/)
    await writeFile(file, JSON.stringify({ gitUserEmail: value }))
    await assert.rejects(createOptions(cliOptions, argv, cwd), /Invalid configuration options: gitUserEmail/)
  }
})

await it('replaces the default labels and lets the CLI override or clear configured labels', async context => {
  const cwd = await mkdtemp(path.join(tmpdir(), 'npm-update-package-options-'))
  context.after(async () => { await rm(cwd, { recursive: true, force: true }) })
  const file = path.join(cwd, 'npm-update-package.config.json')
  const argv = ['node', 'npm-update-package', '--github-token', 'TEST_TOKEN']
  await writeFile(file, JSON.stringify({ labels: ['dependencies'] }))
  const configured = await createOptions(cliOptions, argv, cwd)
  const overridden = await createOptions(cliOptions, [...argv, '--labels', 'npm-update-package', 'bot'], cwd)
  const cleared = await createOptions(cliOptions, [...argv, '--labels'], cwd)
  assert.deepEqual(configured.labels, ['dependencies'])
  assert.deepEqual(overridden.labels, ['npm-update-package', 'bot'])
  assert.deepEqual(cleared.labels, [])

  await writeFile(file, JSON.stringify({ labels: [] }))
  const empty = await createOptions(cliOptions, argv, cwd)
  assert.deepEqual(empty.labels, [])
})

await it('rejects blank labels in configuration and CLI arguments without changing valid names', async context => {
  const cwd = await mkdtemp(path.join(tmpdir(), 'npm-update-package-options-'))
  context.after(async () => { await rm(cwd, { recursive: true, force: true }) })
  const file = path.join(cwd, 'npm-update-package.config.json')
  const argv = ['node', 'npm-update-package', '--github-token', 'TEST_TOKEN']

  await writeFile(file, JSON.stringify({ labels: ['needs review'] }))
  const configured = await createOptions(cliOptions, argv, cwd)
  const overridden = await createOptions(cliOptions, [...argv, '--labels', 'ready to merge'], cwd)
  assert.deepEqual(configured.labels, ['needs review'])
  assert.deepEqual(overridden.labels, ['ready to merge'])

  const invalidLists = [[''], ['dependencies', ' \t']]
  for (const labels of invalidLists) {
    await assert.rejects(createOptions(cliOptions, [...argv, '--labels', ...labels], cwd), /Failed to parse command-line options/)
  }
  for (const labels of invalidLists) {
    await writeFile(file, JSON.stringify({ labels }))
    await assert.rejects(createOptions(cliOptions, argv, cwd), /Invalid configuration options: labels/)
  }
})

await it('rejects blank ignoreDeps entries by position in files and CLI arguments', async context => {
  const cwd = await mkdtemp(path.join(tmpdir(), 'npm-update-package-options-'))
  context.after(async () => { await rm(cwd, { recursive: true, force: true }) })
  const file = path.join(cwd, 'npm-update-package.config.json')
  const argv = ['node', 'npm-update-package', '--github-token', 'TEST_TOKEN']

  await writeFile(file, JSON.stringify({ ignoreDeps: [] }))
  const options = await createOptions(cliOptions, argv, cwd)
  assert.deepEqual(options.ignoreDeps, [])
  await assert.rejects(createOptions(cliOptions, [...argv, '--ignore-deps', ''], cwd), /--ignore-deps\[0\]/)
  await assert.rejects(createOptions(cliOptions, [...argv, '--ignore-deps', 'eslint', ' \t'], cwd), /--ignore-deps\[1\]/)

  await writeFile(file, JSON.stringify({ ignoreDeps: ['eslint', ''] }))
  await assert.rejects(createOptions(cliOptions, argv, cwd), /ignoreDeps\[1\]/)
  await writeFile(file, JSON.stringify({ ignoreDeps: [' \t'] }))
  await assert.rejects(createOptions(cliOptions, [...argv, '--ignore-deps', 'jest'], cwd), /ignoreDeps\[0\]/)
})

await it('uses explicit CLI values before config values and defaults', async (context) => {
  const cwd = await mkdtemp(path.join(tmpdir(), 'npm-update-package-options-'))
  context.after(async () => { await rm(cwd, { recursive: true, force: true }) })
  await writeFile(path.join(cwd, 'npm-update-package.config.json'), JSON.stringify({
    alignTypes: true,
    draftPr: true,
    ignoreDeps: ['from-config'],
    logLevel: 'debug',
    reviewers: ['from-config']
  }))

  const options = await createOptions(cliOptions, [
    'node', 'npm-update-package', '--github-token=TEST_TOKEN',
    '--align-types', 'false', '--draft-pr', 'false', '--ignore-deps', 'from-cli'
  ], cwd)

  assert.equal(options.alignTypes, false)
  assert.equal(options.draftPr, false)
  assert.deepEqual(options.ignoreDeps, ['from-cli'])
  assert.equal(options.logLevel, LogLevel.Debug)
  assert.deepEqual(options.reviewers, ['from-config'])
  assert.equal(options.githubToken, 'TEST_TOKEN')
})

await it('allows the CLI to override the Node.js version source', async context => {
  const cwd = await mkdtemp(path.join(tmpdir(), 'npm-update-package-options-'))
  context.after(async () => { await rm(cwd, { recursive: true, force: true }) })
  await writeFile(path.join(cwd, 'npm-update-package.config.json'), '{"nodeVersionSource":"volta"}')
  const argv = ['node', 'npm-update-package', '--github-token', 'TEST_TOKEN']
  const configured = await createOptions(cliOptions, argv, cwd)
  const overridden = await createOptions(cliOptions, [...argv, '--node-version-source', 'node-version'], cwd)
  assert.equal(configured.nodeVersionSource, 'volta')
  assert.equal(overridden.nodeVersionSource, 'node-version')
})

await it('rejects a CLI override without a value when the option requires a string', async (context) => {
  const cwd = await mkdtemp(path.join(tmpdir(), 'npm-update-package-options-'))
  context.after(async () => { await rm(cwd, { recursive: true, force: true }) })
  await writeFile(path.join(cwd, 'npm-update-package.config.json'), '{"prBodyNotes":"Test notes"}')

  await assert.rejects(createOptions(cliOptions, [
    'node', 'npm-update-package', '--github-token', 'TEST_TOKEN', '--pr-body-notes'
  ], cwd), { message: 'Failed to parse command-line options.' })
})

await it('uses defaults for undefined config values and preserves explicitly set values', async (context) => {
  const cwd = await mkdtemp(path.join(tmpdir(), 'npm-update-package-options-'))
  context.after(async () => { await rm(cwd, { recursive: true, force: true }) })
  await writeFile(path.join(cwd, 'npm-update-package.config.mjs'), `
    export default {
      logLevel: undefined,
      fetchChangeLogs: false,
      reviewers: [],
      reviewersSampleSize: 0
    }
  `)

  const options = await createOptions(cliOptions, [
    'node', 'npm-update-package', '--github-token', 'TEST_TOKEN'
  ], cwd)

  assert.equal(options.logLevel, LogLevel.Info)
  assert.equal(options.fetchChangeLogs, false)
  assert.deepEqual(options.reviewers, [])
  assert.equal(options.reviewersSampleSize, 0)
})

await it('appends enabled overrides from the CLI and defaults to no ignored names', async context => {
  const cwd = await mkdtemp(path.join(tmpdir(), 'npm-update-package-options-'))
  context.after(async () => { await rm(cwd, { recursive: true, force: true }) })
  const off = { matchPackageNames: ['*'], enabled: false }
  const on = { matchPackageNames: ['foo'], enabled: true }
  await writeFile(path.join(cwd, 'npm-update-package.config.json'), JSON.stringify({ packageRules: [off] }))
  const options = await createOptions(cliOptions, [
    'node', 'npm-update-package', '--github-token', 'TEST_TOKEN', '--package-rules', JSON.stringify([on])
  ], cwd)
  assert.deepEqual(options.ignoreDeps, [])
  assert.deepEqual(options.packageRules, [off, on])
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

await it('trims group names from both file and CLI rules without changing internal spaces', async context => {
  const cwd = await mkdtemp(path.join(tmpdir(), 'npm-update-package-options-'))
  context.after(async () => { await rm(cwd, { recursive: true, force: true }) })
  const fileRule = { matchPackageNames: ['express'], groupName: ' Server  Packages' }
  const cliRule = { matchPackageNames: ['@types/express'], groupName: 'Server  Packages ' }
  await writeFile(path.join(cwd, 'npm-update-package.config.json'), JSON.stringify({ packageRules: [fileRule] }))
  const options = await createOptions(cliOptions, [
    'node', 'npm-update-package', '--github-token', 'TEST_TOKEN', '--package-rules', JSON.stringify([cliRule])
  ], cwd)
  assert.deepEqual(options.packageRules, [
    { ...fileRule, groupName: 'Server  Packages' },
    { ...cliRule, groupName: 'Server  Packages' }
  ])
})

await it('rejects the removed prBodyGithubHost setting', async context => {
  const cwd = await mkdtemp(path.join(tmpdir(), 'npm-update-package-options-'))
  context.after(async () => { await rm(cwd, { recursive: true, force: true }) })
  await writeFile(path.join(cwd, 'npm-update-package.config.json'), '{"prBodyGithubHost":"github.com"}')
  await assert.rejects(createOptions(cliOptions, [
    'node', 'npm-update-package', '--github-token', 'TEST_TOKEN'
  ], cwd), /Unknown configuration options: prBodyGithubHost/)
})
