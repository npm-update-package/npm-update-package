import assert from 'node:assert/strict'
import {
  mkdir,
  mkdtemp,
  rm,
  writeFile
} from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import process from 'node:process'
import {
  describe,
  it,
  type TestContext
} from 'node:test'
import { execa } from 'execa'
import type { OutdatedPackage } from '../../core/OutdatedPackage.js'
import type { PackageUpdater } from '../../core/PackageUpdater.js'
import { CommitMessageCreator } from '../../git/CommitMessageCreator.js'
import { Git } from '../../git/Git.js'
import { BranchFinder } from '../../github/branch/finder/BranchFinder.js'
import type {
  Branch,
  PullRequest
} from '../../github/GitHub.js'
import { createMetadataSection } from '../../github/pull-request/creator/createMetadataSection.js'
import type { PullRequestCreator } from '../../github/pull-request/creator/PullRequestCreator.js'
import { PullRequestFinder } from '../../github/pull-request/finder/PullRequestFinder.js'
import { extractPullRequestMetadata } from '../../github/pull-request/metadata/extractPullRequestMetadata.js'
import { DependencyType } from '../../package-json/DependencyType.js'
import type { PackageManager } from '../../package-manager/PackageManager.js'
import { SemVer } from '../../semver/SemVer.js'
import { SemVerLevel } from '../../semver/SemVerLevel.js'
import { Terminal } from '../../terminal/Terminal.js'
import { Create } from '../create/Create.js'
import { Update } from './Update.js'

const legacyBranch = 'npm-update-package/example/v1.1.0'
const messageCreator = new CommitMessageCreator('Update {{{packageName}}} to {{{newVersion}}}')
const previous: OutdatedPackage = {
  name: 'example',
  currentVersion: SemVer.of('1.0.0'),
  newVersion: SemVer.of('1.1.0'),
  level: SemVerLevel.Minor,
  dependencyType: DependencyType.Dependencies
}
const next = { ...previous, newVersion: SemVer.of('1.2.0') }

const setup = async (context: TestContext) => {
  const { mock } = context
  const original = process.cwd()
  const root = await mkdtemp(path.join(tmpdir(), 'npm-update-package-update-'))
  const work = path.join(root, 'work')
  const remote = path.join(root, 'remote.git')
  context.after(async () => {
    process.chdir(original)
    await rm(root, { recursive: true, force: true })
  })
  await mkdir(work)
  const command = async (...args: string[]) => {
    const { stdout } = await execa('git', args, { cwd: work })
    return stdout
  }
  const manifest = async (version: string) => {
    await writeFile(path.join(work, 'package.json'), JSON.stringify({
      name: 'test-project',
      version: '1.0.0',
      dependencies: { example: version }
    }))
  }
  await command('init', '--bare', remote)
  await command('init', '-b', 'main')
  await command('config', 'user.name', 'Fixture Bot')
  await command('config', 'user.email', 'fixture@example.test')
  await command('config', 'commit.gpgsign', 'false')
  await command('remote', 'add', 'origin', remote)
  await manifest('1.0.0')
  await writeFile(path.join(work, 'package-lock.json'), '{}')
  await command('add', '.')
  await command('commit', '-m', 'Seed project')
  await command('push', 'origin', 'main')
  await command('switch', '-c', legacyBranch)
  await manifest('1.1.0')
  await command('add', 'package.json')
  await command('commit', '-m', messageCreator.create(previous))
  await command('push', 'origin', legacyBranch)
  await command('switch', 'main')
  const remoteHead = async () => {
    const listing = await command('ls-remote', 'origin', `refs/heads/${legacyBranch}`)
    return listing.split('\t', 1)[0] ?? ''
  }
  const head = await remoteHead()
  const repo = { id: 1 }
  const pullRequest = {
    number: 42,
    state: 'open',
    title: 'Update example to 1.1.0',
    body: createMetadataSection(previous),
    head: { ref: legacyBranch, sha: head, repo },
    base: { ref: 'main', repo },
    labels: [{ name: 'npm-update-package' }],
    html_url: 'https://github.com/example/project/pull/42'
  } as unknown as PullRequest

  process.chdir(work)
  const git = new Git(new Terminal())
  const packageManager = {
    packageFile: 'package.json',
    lockFile: 'package-lock.json',
    install: mock.fn(async () => {})
  } as unknown as PackageManager
  const packageUpdater = {
    update: mock.fn(async ({ newVersion }: OutdatedPackage) => { await manifest(newVersion.version) })
  } as unknown as PackageUpdater
  const update = mock.fn<PullRequestCreator['update']>(async () => {})
  const open = mock.fn<PullRequestCreator['create']>(async () => ({ html_url: pullRequest.html_url }) as Awaited<ReturnType<PullRequestCreator['create']>>)
  const create = mock.fn<Create['process']>(async outdatedPackage => ({ status: 'created', outdatedPackage }))
  const pullRequestCreator = {
    defaultBranch: 'main',
    create: open,
    verifyCurrent: async () => {},
    createDetails: async (outdatedPackage: OutdatedPackage, sha: string) => ({
      title: messageCreator.create(outdatedPackage),
      body: createMetadataSection(outdatedPackage, sha)
    }),
    update
  } as unknown as PullRequestCreator
  const processor = (pullRequests: PullRequest[], names: string[] = []) => new Update({
    git,
    packageManager,
    pullRequestCreator,
    branchFinder: new BranchFinder(names.map(name => ({ name }) as Branch)),
    commitMessageCreator: messageCreator,
    pullRequestFinder: new PullRequestFinder(pullRequests),
    packageUpdater,
    create: { process: create } as unknown as Create
  })
  const createSeries = new Create({
    git,
    packageManager,
    pullRequestCreator,
    branchFinder: new BranchFinder([]),
    commitMessageCreator: messageCreator,
    packageUpdater
  })
  return { command, create, createSeries, head, manifest, open, processor, pullRequest, remoteHead, update }
}

await describe('update strategy', async () => {
  await it('pushes to the existing version-specific branch and updates the same pull request', async context => {
    const { command, create, head, processor, pullRequest, remoteHead, update } = await setup(context)
    await writeFile('README.md', 'An unrelated base change\n')
    await command('add', 'README.md')
    await command('commit', '-m', 'Advance the base')
    const base = await command('rev-parse', 'HEAD')
    await command('push', 'origin', 'main')

    const result = await processor([pullRequest]).process(next)
    assert.equal(result.status, 'updated')
    const newHead = await remoteHead()
    assert.notEqual(newHead, head)
    assert.equal(await command('show', '-s', '--format=%P', newHead), `${head} ${base}`)
    assert.equal(create.mock.callCount(), 0)
    const [target, sha, details] = update.mock.calls[0]?.arguments ?? []
    assert.equal(target?.number, 42)
    assert.equal(sha, newHead)
    assert.equal(details?.title, 'Update example to 1.2.0')
    assert.equal(extractPullRequestMetadata(details?.body ?? '')?.headSha, newHead)
    assert.equal(await command('status', '--porcelain'), '')
    assert.equal(await command('branch', '--show-current'), 'main')
  })

  await it('repairs a failed PR edit on the next run without pushing a second commit', async context => {
    const { processor, pullRequest, remoteHead, update } = await setup(context)
    update.mock.mockImplementationOnce(async () => { throw new Error('PR edit failed') })
    const managed = { ...pullRequest, body: createMetadataSection(previous, pullRequest.head.sha) }
    const firstAttempt = await processor([managed]).process(next)
    assert.equal(firstAttempt.status, 'failed')
    const pushed = await remoteHead()
    assert.notEqual(pushed, pullRequest.head.sha)

    const stale = { ...managed, head: { ...managed.head, sha: pushed } }
    const retried = await processor([stale]).process(next)
    assert.equal(retried.status, 'updated')
    assert.equal(await remoteHead(), pushed)
    assert.equal(update.mock.callCount(), 2)
    assert.equal(update.mock.calls[1]?.arguments[1], pushed)
  })

  await it('preserves a manual commit on an existing managed branch', async context => {
    const { command, processor, pullRequest, remoteHead, update } = await setup(context)
    await command('switch', legacyBranch)
    await writeFile('manual.txt', 'manual work\n')
    await command('add', 'manual.txt')
    await command('commit', '-m', 'User change')
    await command('push', 'origin', legacyBranch)
    await command('switch', 'main')
    const edited = await remoteHead()

    const managed = {
      ...pullRequest,
      body: createMetadataSection(previous, pullRequest.head.sha),
      head: { ...pullRequest.head, sha: edited }
    }
    const result = await processor([managed]).process(next)
    assert.equal(result.status, 'skipped')
    assert.equal(await remoteHead(), edited)
    assert.equal(update.mock.callCount(), 0)
  })

  await it('repairs the previous series when the next candidate starts a new series', async context => {
    const { create, processor, pullRequest, remoteHead, update } = await setup(context)
    update.mock.mockImplementationOnce(async () => { throw new Error('PR edit failed') })
    const firstAttempt = await processor([pullRequest]).process(next)
    assert.equal(firstAttempt.status, 'failed')
    const pushed = await remoteHead()

    const stale = { ...pullRequest, head: { ...pullRequest.head, sha: pushed } }
    const major = { ...next, newVersion: SemVer.of('2.0.0'), level: SemVerLevel.Major }
    const result = await processor([stale]).process(major)
    assert.equal(result.status, 'created')
    assert.equal(await remoteHead(), pushed)
    assert.equal(update.mock.calls[1]?.arguments[1], pushed)
    assert.equal(create.mock.calls[0]?.arguments[1], 'npm-update-package/example/v2.x')
  })

  await it('restores the working tree when merging the current base conflicts', async context => {
    const { command, head, manifest, processor, pullRequest, remoteHead, update } = await setup(context)
    await manifest('1.0.1')
    await command('add', 'package.json')
    await command('commit', '-m', 'Change the dependency on the base')

    const result = await processor([pullRequest]).process({ ...next, currentVersion: SemVer.of('1.0.1') })
    assert.equal(result.status, 'skipped')
    assert.equal(await remoteHead(), head)
    assert.equal(update.mock.callCount(), 0)
    assert.equal(await command('status', '--porcelain'), '')
    assert.equal(await command('branch', '--show-current'), 'main')
  })

  await it('skips ambiguous matches and creates a new series on a free branch', async context => {
    const { create, processor, pullRequest, update } = await setup(context)
    const second = { ...pullRequest, number: 43, head: { ...pullRequest.head, ref: 'npm-update-package/example/v1.x' } }
    const ambiguous = await processor([pullRequest, second]).process(next)
    assert.equal(ambiguous.status, 'skipped')
    assert.equal(update.mock.callCount(), 0)
    assert.equal(create.mock.callCount(), 0)

    const major = { ...next, newVersion: SemVer.of('2.0.0'), level: SemVerLevel.Major }
    const majorResult = await processor([pullRequest], ['npm-update-package/example/v2.x']).process(major)
    assert.equal(majorResult.status, 'created')
    assert.equal(create.mock.calls[0]?.arguments[1], 'npm-update-package/example/v2.x-2')

    const zero = { ...next, newVersion: SemVer.of('0.3.5') }
    const zeroResult = await processor([]).process(zero)
    assert.equal(zeroResult.status, 'created')
    assert.equal(create.mock.calls[1]?.arguments[1], 'npm-update-package/example/v0.3.x')
  })

  await it('records the pushed head when creating a pull request on a series branch', async context => {
    const { command, createSeries, open } = await setup(context)
    const branchName = 'npm-update-package/example/v1.x'
    const result = await createSeries.process(next, branchName)

    assert.equal(result.status, 'created')
    const listing = await command('ls-remote', 'origin', `refs/heads/${branchName}`)
    const [headSha] = listing.split('\t', 1)
    assert.ok(headSha)
    assert.deepEqual(open.mock.calls[0]?.arguments, [{ outdatedPackage: next, branchName, headSha }])
    assert.equal(await command('branch', '--show-current'), 'main')
  })
})
