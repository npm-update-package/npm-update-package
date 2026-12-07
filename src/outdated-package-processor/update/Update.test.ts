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
import type { PullRequestsCloser } from '../../github/pull-request/closer/PullRequestsCloser.js'
import type { PullRequestEditor } from '../../github/pull-request/editor/PullRequestEditor.js'
import { PullRequestFinder } from '../../github/pull-request/finder/PullRequestFinder.js'
import { extractPullRequestMetadata } from '../../github/pull-request/metadata/extractPullRequestMetadata.js'
import { DependencyType } from '../../package-json/DependencyType.js'
import type { PackageManager } from '../../package-manager/PackageManager.js'
import { SemVer } from '../../semver/SemVer.js'
import { SemVerLevel } from '../../semver/SemVerLevel.js'
import { Terminal } from '../../terminal/Terminal.js'
import { Create } from '../create/Create.js'
import { Recreate } from '../recreate/Recreate.js'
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
// eslint-disable-next-line unicorn/no-null -- GitHub returns null for pull requests without a body.
const emptyPullRequestBody: PullRequest['body'] = null

const setup = async (context: TestContext, baseVersion = '1.0.0') => {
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
  await manifest(baseVersion)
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
  const updatePackage = mock.fn(async ({ newVersion }: OutdatedPackage) => { await manifest(newVersion.version) })
  const packageUpdater = {
    update: updatePackage
  } as unknown as PackageUpdater
  const update = mock.fn<PullRequestEditor['update']>(async () => {})
  const create = mock.fn<PullRequestCreator['create']>(async () => ({ html_url: pullRequest.html_url }) as Awaited<ReturnType<PullRequestCreator['create']>>)
  const pullRequestCreator = {
    defaultBranch: 'main',
    create,
    createDetails: async (outdatedPackage: OutdatedPackage, sha: string) => ({
      title: messageCreator.create(outdatedPackage),
      body: createMetadataSection(outdatedPackage, sha)
    })
  } as unknown as PullRequestCreator
  const pullRequestEditor = { verifyCurrent: async () => {}, update } as unknown as PullRequestEditor
  const close = mock.fn<PullRequestsCloser['close']>(async () => {})
  const dependencies = (pullRequests: PullRequest[], names: string[] = []) => ({
    git,
    packageManager,
    pullRequestCreator,
    pullRequestEditor,
    branchFinder: new BranchFinder(names.map(name => ({ name }) as Branch)),
    commitMessageCreator: messageCreator,
    pullRequestFinder: new PullRequestFinder(pullRequests),
    pullRequestsCloser: { close } as unknown as PullRequestsCloser,
    packageUpdater
  })
  const processor = (pullRequests: PullRequest[], names: string[] = []) => new Update(dependencies(pullRequests, names))
  return { close, command, create, dependencies, git, head, manifest, processor, pullRequest, remoteHead, update, updatePackage }
}

await describe('update strategy', async () => {
  await it('skips a local checkout ahead of the remote default branch without pushing', async context => {
    const { command, create, head, processor, pullRequest, remoteHead, updatePackage } = await setup(context)
    await command('switch', '-c', 'local-feature')
    await writeFile('local-only.txt', 'Unpublished work\n')
    await command('add', 'local-only.txt')
    await command('commit', '-m', 'Keep this commit local')

    const existing = await processor([pullRequest]).process(next)
    const fresh = await processor([]).process(next)
    assert.equal(existing.status, 'skipped')
    assert.equal(fresh.status, 'skipped')
    assert.equal(await remoteHead(), head)
    assert.equal(updatePackage.mock.callCount(), 0)
    assert.equal(create.mock.callCount(), 0)
    assert.equal(await command('branch', '--show-current'), 'local-feature')
  })

  await it('uses a free series branch when the preferred branch belongs to an unmanaged PR', async context => {
    const { command, create, head, processor, pullRequest, update } = await setup(context)
    const preferred = 'npm-update-package/example/v1.x'
    await command('push', 'origin', `${head}:refs/heads/${preferred}`)
    const unmanaged = { ...pullRequest, labels: [], head: { ...pullRequest.head, ref: preferred } }

    const result = await processor([unmanaged]).process(next)

    assert.equal(result.status, 'created')
    assert.equal(create.mock.calls[0]?.arguments[0]?.branchName, `${preferred}-2`)
    assert.equal(update.mock.callCount(), 0)
    const remoteRef = await command('ls-remote', 'origin', `refs/heads/${preferred}`)
    assert.equal(remoteRef.split('\t', 1)[0], head)
  })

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
    const prerelease = '1.0.0-beta.1'
    const { close, create, dependencies, processor, pullRequest, remoteHead, update } = await setup(context, prerelease)
    const selected = { ...next, currentVersion: SemVer.of(prerelease, true) }
    update.mock.mockImplementationOnce(async () => { throw new Error('PR edit failed') })
    const managed = { ...pullRequest, body: createMetadataSection(previous, pullRequest.head.sha) }
    const firstAttempt = await processor([managed]).process(selected)
    assert.equal(firstAttempt.status, 'failed')
    const pushed = await remoteHead()
    assert.notEqual(pushed, pullRequest.head.sha)

    const stale = { ...managed, head: { ...managed.head, sha: pushed } }
    const createResult = await new Create(dependencies([managed])).process(selected)
    const recreateResult = await new Recreate(dependencies([stale])).process(selected)
    assert.equal(createResult.status, 'skipped')
    assert.equal(recreateResult.status, 'skipped')
    assert.equal(create.mock.callCount(), 0)
    assert.equal(close.mock.callCount(), 0)
    const retried = await processor([stale]).process(selected)
    assert.equal(retried.status, 'updated')
    assert.equal(await remoteHead(), pushed)
    assert.equal(update.mock.callCount(), 2)
    assert.equal(update.mock.calls[1]?.arguments[1], pushed)
    const details = update.mock.calls[1]?.arguments[2]
    assert.equal(extractPullRequestMetadata(details?.body ?? '')?.packages[0]?.currentVersion, prerelease)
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
    const legacyResult = await processor([{ ...managed, body: pullRequest.body }]).process(next)
    assert.equal(legacyResult.status, 'skipped')
    assert.equal(await remoteHead(), edited)
    assert.equal(update.mock.callCount(), 0)
  })

  await it('repairs the previous series when the next candidate starts a new series', async context => {
    const { close, create, dependencies, processor, pullRequest, remoteHead, update } = await setup(context)
    update.mock.mockImplementationOnce(async () => { throw new Error('PR edit failed') })
    const firstAttempt = await processor([pullRequest]).process(next)
    assert.equal(firstAttempt.status, 'failed')
    const pushed = await remoteHead()

    const stale = { ...pullRequest, head: { ...pullRequest.head, sha: pushed } }
    const switched = await new Recreate(dependencies([stale])).process(next)
    assert.equal(switched.status, 'skipped')
    assert.equal(close.mock.callCount(), 0)
    const major = { ...next, newVersion: SemVer.of('2.0.0'), level: SemVerLevel.Major }
    const result = await processor([stale]).process(major)
    assert.equal(result.status, 'created')
    assert.equal(await remoteHead(), pushed)
    assert.equal(update.mock.calls[1]?.arguments[1], pushed)
    assert.equal(create.mock.calls[0]?.arguments[0]?.branchName, 'npm-update-package/example/v2.x')
  })

  await it('restores the working tree when merging the current base conflicts', async context => {
    const { command, head, manifest, processor, pullRequest, remoteHead, update } = await setup(context)
    await manifest('1.0.1')
    await command('add', 'package.json')
    await command('commit', '-m', 'Change the dependency on the base')
    await command('push', 'origin', 'main')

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
    assert.equal(create.mock.calls[0]?.arguments[0]?.branchName, 'npm-update-package/example/v2.x-2')

    const zero = { ...next, newVersion: SemVer.of('0.3.5') }
    const zeroResult = await processor([]).process(zero)
    assert.equal(zeroResult.status, 'created')
    assert.equal(create.mock.calls[1]?.arguments[0]?.branchName, 'npm-update-package/example/v0.3.x')
  })

  await it('records the pushed head when creating a pull request on a series branch', async context => {
    const { command, create, processor } = await setup(context)
    const branchName = 'npm-update-package/example/v1.x'
    const result = await processor([]).process(next)

    assert.equal(result.status, 'created')
    const listing = await command('ls-remote', 'origin', `refs/heads/${branchName}`)
    const [headSha] = listing.split('\t', 1)
    assert.ok(headSha)
    assert.deepEqual(create.mock.calls[0]?.arguments, [{ outdatedPackage: next, branchName, headSha }])
    assert.equal(await command('branch', '--show-current'), 'main')
  })

  await it('does no work for an up-to-date, moved, or unverifiable pull request', async context => {
    const { command, create, head, manifest, processor, pullRequest, remoteHead, update, updatePackage } = await setup(context)
    const ref = 'npm-update-package/example/v1.x'
    await command('push', 'origin', `${head}:refs/heads/${ref}`)
    const suffixed = `${ref}-2`
    await command('push', 'origin', `${head}:refs/heads/${suffixed}`)

    const cases = [
      { candidate: pullRequest, target: previous },
      {
        candidate: { ...pullRequest, body: createMetadataSection(previous, head), head: { ...pullRequest.head, ref: suffixed } },
        target: previous
      },
      { candidate: { ...pullRequest, body: emptyPullRequestBody }, target: next },
      { candidate: { ...pullRequest, body: createMetadataSection({ ...previous, newVersion: SemVer.of('2.1.0') }) }, target: next },
      { candidate: pullRequest, target: { ...next, dependencyType: DependencyType.DevDependencies } },
      { candidate: { ...pullRequest, head: { ...pullRequest.head, sha: 'stale' } }, target: next },
      { candidate: { ...pullRequest, head: { ...pullRequest.head, ref } }, target: next },
      {
        candidate: {
          ...pullRequest,
          body: createMetadataSection({ ...previous, newVersion: SemVer.of('1.1.1') }, head)
        },
        target: next
      }
    ]
    for (const { candidate, target } of cases) {
      const result = await processor([candidate]).process(target)
      assert.equal(result.status, 'skipped')
    }

    await manifest('1.0.1')
    const dirtyResult = await processor([pullRequest]).process(next)
    assert.equal(dirtyResult.status, 'skipped')
    assert.equal(await command('status', '--porcelain'), ' M package.json')
    assert.equal(await remoteHead(), head)
    assert.equal(create.mock.callCount(), 0)
    assert.equal(updatePackage.mock.callCount(), 0)
    assert.equal(update.mock.callCount(), 0)
  })

  await it('rolls back when the prepared manifest does not contain the selected version', async context => {
    const { command, head, manifest, processor, pullRequest, remoteHead, update, updatePackage } = await setup(context)
    updatePackage.mock.mockImplementation(async () => { await manifest('1.3.0') })

    const result = await processor([pullRequest]).process(next)

    assert.equal(result.status, 'skipped')
    assert.equal(await remoteHead(), head)
    assert.equal(await command('status', '--porcelain'), '')
    assert.equal(update.mock.callCount(), 0)
    updatePackage.mock.mockImplementation(async () => { await manifest('invalid-version') })
    const invalid = await processor([pullRequest]).process(next)
    assert.equal(invalid.status, 'skipped')
  })

  await it('rejects a recovery marker that does not agree with the branch or recorded parent', async context => {
    const { git, head, processor, pullRequest, remoteHead, update } = await setup(context)
    const parent = 'previous-head'
    const author = await git.getAuthor()
    const commit = { parents: [parent], message: '', author }
    const getCommit = context.mock.method(git, 'getCommit')
    const pending = { ...pullRequest, body: createMetadataSection(previous, parent) }
    const cases = [
      { ...commit, message: 'npm-update-package-pr: 42 1.0.0 1.2.0', parents: [] },
      { ...commit, message: 'npm-update-package-pr: 42 1.0.0 1.2.0', author: 'Another author' },
      { ...commit, message: 'npm-update-package-pr: 42 1.0.0 2.0.0' },
      { ...commit, message: 'npm-update-package-pr: 42 1.3.0 1.2.0' },
      { ...commit, message: 'npm-update-package-pr: 42 1.1.0 1.1.0' },
      { ...commit, message: 'npm-update-package-pr: 42 1.0.0 1.02.0' },
      { ...commit, message: 'npm-update-package-pr: 42 1.0.0 1.2.0' }
    ]
    for (const entry of cases) {
      getCommit.mock.mockImplementation(async () => entry)
      const result = await processor([pending]).process(next)
      assert.equal(result.status, 'skipped')
    }
    assert.equal(await remoteHead(), head)
    assert.equal(update.mock.callCount(), 0)
  })

  await it('preserves a legacy branch with extra files and continues with unrelated release series', async context => {
    const { command, create, processor, pullRequest, remoteHead, update } = await setup(context)
    await command('switch', legacyBranch)
    await writeFile('manual.txt', 'manual work\n')
    await command('add', 'manual.txt')
    await command('commit', '--amend', '--no-edit')
    await command('push', '--force-with-lease', 'origin', legacyBranch)
    await command('switch', 'main')
    const edited = { ...pullRequest, head: { ...pullRequest.head, sha: await remoteHead() } }

    const result = await processor([edited]).process(next)
    assert.equal(result.status, 'skipped')

    const major = { ...next, newVersion: SemVer.of('2.0.0'), level: SemVerLevel.Major }
    const noMetadata = { ...edited, body: emptyPullRequestBody, head: { ...edited.head, ref: 'npm-update-package/example/v0.3.x' } }
    const majorResult = await processor([edited, noMetadata]).process(major)
    assert.equal(majorResult.status, 'created')
    const duplicate = { ...edited, number: 43, head: { ...edited.head, ref: 'npm-update-package/example/v1.x' } }
    const duplicateResult = await processor([edited, duplicate], ['npm-update-package/example/v2.x']).process(major)
    assert.equal(duplicateResult.status, 'created')
    assert.equal(update.mock.callCount(), 0)
    assert.equal(create.mock.callCount(), 2)
  })

  await it('opens a new series even if an earlier interrupted PR edit still fails', async context => {
    const { create, processor, pullRequest, remoteHead, update } = await setup(context)
    update.mock.mockImplementation(async () => { throw new Error('PR edit failed') })
    const interrupted = await processor([pullRequest]).process(next)
    assert.equal(interrupted.status, 'failed')
    const pushed = await remoteHead()
    const stale = { ...pullRequest, head: { ...pullRequest.head, sha: pushed } }
    const other = { ...pullRequest, number: 43, head: { ...pullRequest.head, ref: 'npm-update-package/example/manual' } }
    const major = { ...next, newVersion: SemVer.of('2.0.0'), level: SemVerLevel.Major }

    const result = await processor([stale, other]).process(major)

    assert.equal(result.status, 'created')
    assert.equal(update.mock.callCount(), 2)
    assert.equal(await remoteHead(), pushed)
    assert.equal(create.mock.calls[0]?.arguments[0]?.branchName, 'npm-update-package/example/v2.x')
  })
})
