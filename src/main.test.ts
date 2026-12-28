import { ExecaError } from 'execa'
import assert from 'node:assert/strict'
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import process from 'node:process'
import { after, beforeEach, describe, it, mock } from 'node:test'
import { mockNpmCheckUpdates } from '../test/mockNpmCheckUpdates.js'
import type { OutdatedPackage } from './core/OutdatedPackage.js'
import type { PackageUpdateGroup } from './core/PackageUpdateGroup.js'
import { createBranchName } from './git/createBranchName.js'
import { createGroupBranchName } from './git/createGroupBranchName.js'
import {
  GitHub,
  type Branch,
  type CreatedPullRequest,
  type Label,
  type PullRequest,
  type Repository
} from './github/GitHub.js'
import { createMetadataSection } from './github/pull-request/creator/createMetadataSection.js'
import { extractPullRequestMetadata } from './github/pull-request/metadata/extractPullRequestMetadata.js'
import { logger } from './logger/logger.js'
import { LogLevel } from './logger/LogLevel.js'
import type { Options } from './options/Options.js'
import { OutdatedPullRequestStrategy } from './outdated-package-processor/OutdatedPullRequestStrategy.js'
import { DependencyType } from './package-json/DependencyType.js'
import { parseSemVer } from './semver/parseSemVer.js'
import { SemVerLevel } from './semver/SemVerLevel.js'
import type { runCommand } from './terminal/runCommand.js'

const options: Options = {
  alignTypes: true,
  dependencyTypes: [DependencyType.Dependencies],
  draftPr: false,
  fetchChangeLogs: false,
  githubToken: 'test-token-to-redact',
  gitUserEmail: 'bot@example.com',
  gitUserName: 'example-bot',
  labels: ['npm-update-package'],
  logLevel: LogLevel.Info,
  nodeVersionSource: 'engines',
  outdatedPrStrategy: OutdatedPullRequestStrategy.Replace
}

const examplePackage: OutdatedPackage = {
  name: 'example',
  currentVersion: parseSemVer('1.0.0'),
  newVersion: parseSemVer('2.0.0'),
  level: SemVerLevel.Major,
  dependencyType: DependencyType.Dependencies
}

const groupFor = (pkg: OutdatedPackage): PackageUpdateGroup => ({
  name: 'Related',
  packages: [{ ...pkg, name: 'created-package' }, { ...pkg, name: 'skipped-package' }]
})

const originalDirectory = process.cwd()
const project = await mkdtemp(path.join(tmpdir(), 'npm-update-package-main-tests-'))
after(async () => {
  process.chdir(originalDirectory)
  await rm(project, { recursive: true, force: true })
})
await writeFile(path.join(project, 'package-lock.json'), '{}')
await writeFile(path.join(project, 'package.json'), JSON.stringify({
  name: 'test-project',
  version: '1.0.0',
  dependencies: {
    example: '1.0.0',
    'created-package': '1.0.0',
    'skipped-package': '1.0.0',
    'failed-package': '1.0.0'
  }
}))
process.chdir(project)

const { run } = await mockNpmCheckUpdates()
const runCommandMock = mock.fn<typeof runCommand>()
mock.module('execa', {
  namedExports: {
    ExecaError,
    execa: async (command: string, args: string[]) => ({ stdout: await runCommandMock(command, ...args) })
  }
})
const { main } = await import('./main.js')
const { Npm } = await import('./package-manager/npm/Npm.js')

await describe('main', async () => {
  beforeEach(() => {
    runCommandMock.mock.resetCalls()
    runCommandMock.mock.mockImplementation(async () => { throw new Error('unexpected command') })
  })

  await it('redacts the token and exits without using Git when all packages are current', async ({ mock }) => {
    run.mock.mockImplementation(async () => ({}))
    const info = mock.method(logger, 'info')
    const debug = mock.method(logger, 'debug')

    await main(options)

    assert.equal(runCommandMock.mock.callCount(), 0)
    assert.deepEqual(info.mock.calls.map(call => call.arguments), [['All packages are up-to-date.']])
    const debugOutput = JSON.stringify(debug.mock.calls.map(call => call.arguments))
    assert.match(debugOutput, /\*\*\*/)
    assert.ok(!debugOutput.includes(options.githubToken))
  })

  await it('waits for matching Node types even when a newer minor is available', async context => {
    const manifest = path.join(project, 'package.json')
    const original = await readFile(manifest)
    context.after(async () => { await writeFile(manifest, original) })
    await writeFile(manifest, JSON.stringify({
      name: 'example',
      version: '1.0.0',
      engines: { node: '^22.23.5 || ^24.0.0' },
      dependencies: { '@types/node': '22.20.0' }
    }))
    run.mock.mockImplementation(async () => ({}))
    runCommandMock.mock.mockImplementation(async (_command, operation) => {
      if (operation === 'config') {
        return 'undefined'
      }
      assert.equal(operation, 'info')
      return '["22.20.1", "22.24.0", "24.0.0"]'
    })

    await main(options)

    assert.ok(runCommandMock.mock.calls.some(call => call.arguments[2] === '@types/node'))
  })

  await it('logs an empty token as an empty string', async ({ mock }) => {
    run.mock.mockImplementation(async () => ({}))
    const debug = mock.method(logger, 'debug')
    const optionsWithoutToken = { ...options, githubToken: '' }

    await main(optionsWithoutToken)

    assert.equal(debug.mock.calls[0]?.arguments[0], `options=${JSON.stringify(optionsWithoutToken)}`)
  })

  await it('stops when the Git remote cannot be parsed', async ({ mock }) => {
    run.mock.mockImplementation(async () => ({ example: '2.0.0' }))
    runCommandMock.mock.mockImplementation(() => Promise.resolve('invalid remote'))
    const fetchRepository = mock.method(GitHub.prototype, 'fetchRepository', async () => { throw new Error('unexpected API call') })

    await assert.rejects(main(options), /Failed to parse remote url\. URL=invalid remote/)
    assert.equal(fetchRepository.mock.callCount(), 0)
  })

  for (const strategy of Object.values(OutdatedPullRequestStrategy)) {
    await it(`${strategy} ignores individual and grouped PRs targeting another base but respects their branches`, async context => {
      const { mock } = context
      const group = groupFor(examplePackage)
      const names = group.packages.map(pkg => pkg.name)
      const versions = Object.fromEntries(names.map(name => [name, '2.0.0']))
      const isDuplicate = strategy === OutdatedPullRequestStrategy.Keep
      const individual = isDuplicate
        ? examplePackage
        : { ...examplePackage, newVersion: parseSemVer('1.1.0'), level: SemVerLevel.Minor }
      const grouped = groupFor(individual)
      const repo = { id: 1, owner: { login: 'example' }, name: 'project' }
      const base = { repo, ref: 'release-1.x' }
      const single = { number: 1, base, head: { repo, ref: createBranchName(individual) }, body: createMetadataSection(individual) }
      const shouldReplace = strategy === OutdatedPullRequestStrategy.Replace
      const requests = [
        single,
        { number: 2, base, head: { repo, ref: createGroupBranchName(grouped) }, body: createMetadataSection(grouped) },
        // Replacing the PR for trunk must leave the shared branch available to the release PR.
        ...(shouldReplace ? [{ ...single, number: 3, base: { repo, ref: 'trunk' } }] : [])
      ] as unknown as PullRequest[]
      run.mock.mockImplementation(async args => {
        if (args?.upgrade !== true) return { example: '2.0.0', ...versions }
        return typeof args.filter === 'string' ? { example: '2.0.0' } : versions
      })
      runCommandMock.mock.mockImplementation(async (_, verb) => verb === 'remote' ? 'https://github.com/example/project.git' : '')
      const packages = Object.fromEntries(names.map(name => [`node_modules/${name}`, { version: '2.0.0' }]))
      const lockfile = path.join(project, 'package-lock.json')
      const original = await readFile(lockfile)
      context.after(async () => { await writeFile(lockfile, original) })
      await writeFile(lockfile, JSON.stringify({ packages }))
      for (const name of ['example', ...names]) {
        const installed = path.join(project, 'node_modules', name)
        await mkdir(installed, { recursive: true })
        await writeFile(path.join(installed, 'package.json'), JSON.stringify({ name, version: '2.0.0' }))
      }
      const api = GitHub.prototype
      mock.method(api, 'fetchRepository', async () => ({ default_branch: 'trunk' } as Repository))
      mock.method(api, 'fetchBranches', async () => requests.map(({ head }) => ({ name: head.ref } as Branch)))
      mock.method(api, 'fetchPullRequests', async () => requests)
      const create = mock.method(api, 'createPullRequest', async () => ({ number: 4 } as CreatedPullRequest))
      const close = mock.method(api, 'closePullRequest', async () => {})
      const remove = mock.method(api, 'deleteBranch', async () => {})

      await main({
        ...options,
        labels: [],
        outdatedPrStrategy: strategy,
        packageRules: [{ matchPackageNames: names, groupName: group.name }]
      })

      assert.deepEqual(create.mock.calls.map(call => [call.arguments[0]?.baseBranch, call.arguments[0]?.headBranch]), [
        ['trunk', createBranchName(examplePackage, isDuplicate)],
        ['trunk', createGroupBranchName(group, true)]
      ])
      assert.deepEqual(close.mock.calls.map(call => call.arguments[0]?.pullNumber), shouldReplace ? [3] : [])
      assert.equal(remove.mock.callCount(), 0)
    })
  }

  await it('warns for each failed PR setting and continues replacement and later updates', async ({ mock }) => {
    const updates = { example: '2.0.0', 'created-package': '2.0.0' }
    run.mock.mockImplementation(async args => typeof args?.filter === 'string' ? { [args.filter]: '2.0.0' } : updates)
    runCommandMock.mock.mockImplementation(async (_, verb) => verb === 'remote' ? 'https://github.com/example/project.git' : '')
    mock.method(Npm.prototype, 'install', async () => {})
    for (const name of Object.keys(updates)) {
      const installed = path.join(project, 'node_modules', name)
      await mkdir(installed, { recursive: true })
      await writeFile(path.join(installed, 'package.json'), JSON.stringify({ name, version: '2.0.0' }))
    }

    const old = { ...examplePackage, newVersion: parseSemVer('1.1.0'), level: SemVerLevel.Minor }
    const repo = { id: 1, owner: { login: 'example' }, name: 'project' }
    const api = GitHub.prototype
    mock.method(api, 'fetchRepository', async () => ({ default_branch: 'main' } as Repository))
    mock.method(api, 'fetchBranches', async () => [])
    mock.method(api, 'fetchPullRequests', async () => [{
      number: 1,
      base: { repo, ref: 'main' },
      head: { repo, ref: createBranchName(old) },
      body: createMetadataSection(old)
    } as unknown as PullRequest])

    mock.method(api, 'fetchLabel', async () => { throw new Error('Label lookup failed') })
    const events: string[] = []
    let nextNumber = 2
    mock.method(api, 'createPullRequest', async () => {
      const number = nextNumber++
      events.push(`create ${number}`)
      return { number, html_url: `https://github.com/example/project/pull/${number}` } as CreatedPullRequest
    })
    const record = (action: string, number: number): void => {
      events.push(`${action} ${number}`)
      if (number === 2) throw new Error('Permission denied')
    }
    mock.method(api, 'addLabels', async ({ issueNumber }: { issueNumber: number }) => { record('labels', issueNumber) })
    mock.method(api, 'addAssignees', async ({ issueNumber }: { issueNumber: number }) => { record('assignees', issueNumber) })
    mock.method(api, 'requestReviewers', async ({ pullNumber }: { pullNumber: number }) => { record('reviews', pullNumber) })
    mock.method(api, 'closePullRequest', async ({ pullNumber }: { pullNumber: number }) => { events.push(`close ${pullNumber}`) })
    mock.method(api, 'deleteBranch', async () => {})
    const warn = mock.method(logger, 'warn')
    const info = mock.method(logger, 'info')

    await main({ ...options, assignees: ['alice'], reviewers: ['bob'] })

    assert.deepEqual(events, [
      'create 2', 'labels 2', 'assignees 2', 'reviews 2', 'close 1',
      'create 3', 'labels 3', 'assignees 3', 'reviews 3'
    ])
    assert.deepEqual(warn.mock.calls.map(call => call.arguments[0]), [
      'Could not check label npm-update-package for example/project. Label lookup failed',
      'Could not add labels for example/project#2. Permission denied',
      'Could not set assignees for example/project#2. Permission denied',
      'Could not request reviews for example/project#2. Permission denied'
    ])
    assert.match(String(info.mock.calls.at(-1)?.arguments[0]), /Created: 2, Skipped: 0, Failed: 0/)
  })

  await it('uses the configured commit identity, processes updates, and reports created, skipped, failed, and ignored packages', async ({ mock }) => {
    const created = { ...examplePackage, name: 'created-package' }
    const skipped = { ...examplePackage, name: 'skipped-package' }
    const failed = { ...examplePackage, name: 'failed-package' }
    const expectedVersion = { [created.name]: '2.0.0' }
    run.mock.mockImplementation(async (runOptions) => {
      if (runOptions?.registryType === 'json') {
        assert.ok(runOptions.registry)
        const versions: unknown = JSON.parse(await readFile(runOptions.registry, 'utf8'))
        assert.deepEqual(versions, expectedVersion)
        return expectedVersion
      }
      if (runOptions?.upgrade === true) {
        return {}
      }
      const filter = runOptions?.filter
      assert.equal(typeof filter, 'function')
      if (typeof filter === 'function') {
        assert.equal(filter(created.name, []), false)
      }
      return { [skipped.name]: '2.0.0', [failed.name]: '2.0.0' }
    })
    runCommandMock.mock.mockImplementation(async (command: string, subcommand: string) => {
      if (command === 'npm') {
        switch (subcommand) {
          case 'config':
            return '0'
          case 'info':
            return '["2.0.0","3.0.0"]'
          default:
            return '{"version":"2.0.0"}'
        }
      }
      return subcommand === 'remote' ? 'https://github.com/example/project.git' : ''
    })
    const install = mock.method(Npm.prototype, 'install', () => Promise.resolve())
    const fetchRepository = mock.method(GitHub.prototype, 'fetchRepository', async () => ({
      default_branch: 'main'
    } as Repository))
    const fetchBranches = mock.method(GitHub.prototype, 'fetchBranches', async () => [])
    const fetchPullRequests = mock.method(GitHub.prototype, 'fetchPullRequests', async () => [{
      number: 2,
      head: { repo: { id: 1 }, ref: createBranchName(skipped) },
      base: { repo: { id: 1 }, ref: 'main' },
      labels: [],
      body: createMetadataSection(skipped)
    } as unknown as PullRequest])
    const fetchLabel = mock.method(GitHub.prototype, 'fetchLabel', async () => ({ name: 'npm-update-package' } as Label))
    const installedPackage = path.join(project, 'node_modules', created.name)
    await mkdir(installedPackage, { recursive: true })
    await writeFile(path.join(installedPackage, 'package.json'), JSON.stringify({ name: created.name, version: '2.0.0' }))
    const addLabels = mock.method(GitHub.prototype, 'addLabels', async () => {})
    const createPullRequest = mock.method(GitHub.prototype, 'createPullRequest', async () => ({
      number: 1,
      html_url: 'https://github.com/example/project/pull/1'
    } as CreatedPullRequest))
    const info = mock.method(logger, 'info')

    await main({
      ...options,
      ignoreDeps: ['ignored-package'],
      packageRules: [{ matchPackageNames: [created.name], allowedVersions: '<3' }]
    })

    const repository = { owner: 'example', repo: 'project' }
    assert.deepEqual(fetchRepository.mock.calls.map(call => call.arguments), [[repository]])
    assert.deepEqual(fetchBranches.mock.calls.map(call => call.arguments), [[repository]])
    assert.deepEqual(fetchPullRequests.mock.calls.map(call => call.arguments), [[repository]])
    const commands = runCommandMock.mock.calls.map(call => call.arguments)
    assert.deepEqual(commands.find(([command]) => command === 'git'), ['git', 'remote', 'get-url', '--push', 'origin'])
    const createdBranch = `npm-update-package/${created.name}-2.0.0`
    assert.deepEqual(commands.filter(([command]) => command === 'npm'), [
      ['npm', 'config', 'get', 'min-release-age'],
      ['npm', 'info', created.name, 'versions', '--json'],
      ['npm', 'view', '--json', '--', `${created.name}@2.0.0`, 'name', 'version', 'deprecated']
    ])
    assert.deepEqual(install.mock.calls.map(call => call.arguments), [[{ name: created.name, version: '2.0.0' }]])
    assert.deepEqual(commands.filter(([command, verb]) => command === 'git' && verb === 'push'), [
      ['git', 'push', 'origin', createdBranch]
    ])
    assert.equal(createPullRequest.mock.callCount(), 1)
    const request = createPullRequest.mock.calls[0]?.arguments[0]
    assert.ok(request)
    assert.deepEqual(commands.filter(([command, verb]) => command === 'git' && verb === 'config'), [])
    assert.deepEqual(commands.filter(([command, verb]) => command === 'git' && verb === '-c'), [
      ['git', '-c', 'user.name=example-bot', '-c', 'user.email=bot@example.com', 'commit', '--message', request.title]
    ])
    const { body, ...attributes } = request
    assert.deepEqual(attributes, {
      ...repository,
      baseBranch: 'main',
      headBranch: createdBranch,
      title: `Update dependency ${created.name} to v2`,
      draft: false
    })
    assert.deepEqual(extractPullRequestMetadata(body)?.packages.map(({ name }) => name), [created.name])
    assert.equal(fetchLabel.mock.callCount(), 1)
    assert.deepEqual(addLabels.mock.calls.map(call => call.arguments), [[{
      ...repository, issueNumber: 1, labels: ['npm-update-package']
    }]])
    assert.deepEqual(info.mock.calls.slice(-2).map(call => call.arguments), [
      [`Processed 3 packages:

Package          Current  Target  Status
---------------  -------  ------  -------
skipped-package  1.0.0    2.0.0   skipped
failed-package   1.0.0    2.0.0   failed
created-package  1.0.0    2.0.0   created

Created: 1, Skipped: 1, Failed: 1`],
      ['Ignored 1 packages: ignored-package']
    ])
  })
  await it('combines independent version and group rules in a single update pull request', async ({ mock }) => {
    const packages = ['created-package', 'skipped-package']
    const versions = { 'created-package': '2.0.0', 'skipped-package': '2.0.0' }
    let shouldOmitGroupMember = false
    run.mock.mockImplementation(async (runOptions) => {
      if (runOptions?.registryType !== 'json') {
        const filter = runOptions?.filter
        assert.equal(typeof filter, 'function')
        if (typeof filter === 'function') {
          assert.equal(filter('created-package', []), false)
          assert.equal(filter('skipped-package', []), true)
        }
        return { 'skipped-package': '2.0.0' }
      }
      assert.ok(runOptions.registry)
      const targets: unknown = JSON.parse(await readFile(runOptions.registry, 'utf8'))
      if (runOptions.upgrade === true) {
        assert.deepEqual(targets, versions)
        return shouldOmitGroupMember ? { 'created-package': '2.0.0' } : versions
      }
      assert.deepEqual(targets, { 'created-package': '2.0.0' })
      return { 'created-package': '2.0.0' }
    })
    runCommandMock.mock.mockImplementation(async (command, ...args) => {
      switch (`${command} ${args[0]}`) {
        case 'git remote':
          return 'https://github.com/example/project.git'
        case 'npm config':
          return '0'
        case 'npm info':
          return '["2.0.0","3.0.0"]'
        case 'npm view':
          assert.equal(args[3], 'created-package@2.0.0')
          return '{"version":"2.0.0"}'
        case 'npm install':
          if (args.includes('--package-lock-only')) {
            assert.deepEqual(args.slice(-2), ['skipped-package@2.0.0', 'created-package@2.0.0'])
            const resolutions = Object.fromEntries(packages.map(name => [`node_modules/${name}`, { version: '2.0.0' }]))
            await writeFile(path.join(project, 'package-lock.json'), JSON.stringify({ packages: resolutions }))
          }
          return ''
        default:
          assert.equal(command, 'git')
          return ''
      }
    })
    for (const name of packages) {
      const installed = path.join(project, 'node_modules', name)
      await mkdir(installed, { recursive: true })
      await writeFile(path.join(installed, 'package.json'), JSON.stringify({ name, version: '2.0.0' }))
    }
    mock.method(GitHub.prototype, 'fetchRepository', async () => ({ default_branch: 'main' } as Repository))
    mock.method(GitHub.prototype, 'fetchBranches', async () => [])
    mock.method(GitHub.prototype, 'fetchPullRequests', async () => [])
    const fetchLabel = mock.method(GitHub.prototype, 'fetchLabel', async () => ({ name: 'npm-update-package' } as Label))
    const addLabels = mock.method(GitHub.prototype, 'addLabels', async () => {})
    const create = mock.method(GitHub.prototype, 'createPullRequest', async () => ({
      number: 1,
      html_url: 'https://github.com/example/project/pull/1'
    } as CreatedPullRequest))

    const groupOptions = {
      ...options,
      labels: [],
      packageRules: [
        { matchPackageNames: ['created-package'], allowedVersions: '<3' },
        { matchPackageNames: packages, groupName: 'Earlier name' },
        { matchPackageNames: packages, groupName: 'Related dependencies' }
      ]
    }
    const info = mock.method(logger, 'info')
    await main(groupOptions)
    assert.equal(fetchLabel.mock.callCount(), 0)
    assert.equal(addLabels.mock.callCount(), 0)

    assert.deepEqual(info.mock.calls.at(-1)?.arguments, [`Processed 2 packages:

Package          Current  Target  Status
---------------  -------  ------  -------
skipped-package  1.0.0    2.0.0   created
created-package  1.0.0    2.0.0   created

Created: 2, Skipped: 0, Failed: 0`])
    assert.equal(create.mock.callCount(), 1)
    const request = create.mock.calls[0]?.arguments[0]
    assert.ok(request)
    assert.equal(request.title, 'Update Related dependencies to v2')
    assert.equal(request.headBranch, 'npm-update-package/related-dependencies')
    assert.deepEqual(extractPullRequestMetadata(request.body)?.packages.map(({ name }) => name), packages.toReversed())
    for (const name of packages) {
      assert.ok(request.body.includes(`## ${name}`))
    }
    const commands = runCommandMock.mock.calls.map(({ arguments: args }) => args)
    assert.deepEqual(commands.filter(([command, verb]) => command === 'git' && verb === 'config'), [])
    assert.deepEqual(commands.filter(([command, verb]) => command === 'git' && verb === '-c'), [
      ['git', '-c', 'user.name=example-bot', '-c', 'user.email=bot@example.com', 'commit', '--message', request.title]
    ])
    assert.equal(commands.filter(([command, verb]) => command === 'git' && verb === 'push').length, 1)

    shouldOmitGroupMember = true
    runCommandMock.mock.resetCalls()
    await main(groupOptions)
    assert.equal(create.mock.callCount(), 1)
    const retryCommands = runCommandMock.mock.calls.map(({ arguments: args }) => args)
    assert.ok(retryCommands.every(([command, verb]) => command !== 'npm' || verb !== 'install'))
    assert.ok(retryCommands.every(([command, verb]) => command !== 'git' || verb !== 'push'))
  })
})
