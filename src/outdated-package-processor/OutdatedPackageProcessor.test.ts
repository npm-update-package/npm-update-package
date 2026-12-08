import assert from 'node:assert/strict'
import {
  describe,
  it,
  type TestContext
} from 'node:test'
import type { OutdatedPackage } from '../core/OutdatedPackage.js'
import type { PackageUpdater } from '../core/PackageUpdater.js'
import { CommitMessageCreator } from '../git/CommitMessageCreator.js'
import { Git } from '../git/Git.js'
import { BranchFinder } from '../github/branch/finder/BranchFinder.js'
import type {
  CreatedPullRequest,
  PullRequest
} from '../github/GitHub.js'
import type { PullRequestsCloser } from '../github/pull-request/closer/PullRequestsCloser.js'
import type { PullRequestCreator } from '../github/pull-request/creator/PullRequestCreator.js'
import { PullRequestFinder } from '../github/pull-request/finder/PullRequestFinder.js'
import { DependencyType } from '../package-json/DependencyType.js'
import { Npm } from '../package-manager/npm/Npm.js'
import { SemVer } from '../semver/SemVer.js'
import { SemVerLevel } from '../semver/SemVerLevel.js'
import { Terminal } from '../terminal/Terminal.js'
import { createOutdatedPackageProcessor } from './createOutdatedPackageProcessor.js'
import { OutdatedPullRequestStrategy } from './OutdatedPullRequestStrategy.js'

const outdatedPackage: OutdatedPackage = {
  name: 'example',
  currentVersion: SemVer.of('1.0.0'),
  newVersion: SemVer.of('2.0.0'),
  level: SemVerLevel.Major,
  dependencyType: DependencyType.Dependencies
}
const branchName = 'npm-update-package/example/v2.0.0'
const existingPullRequest = { number: 1 } as PullRequest
const createdPullRequest = { html_url: 'https://github.com/example/project/pull/2' } as CreatedPullRequest
const rollback = [
  'git checkout package.json package-lock.json',
  'git checkout -',
  `git branch -D ${branchName}`
]

const setup = ({ mock }: TestContext) => {
  const events: string[] = []
  const terminal = new Terminal()
  const run = mock.method(terminal, 'run', async (...args: string[]) => {
    events.push(args.join(' '))
    return ''
  })
  const branchFinder = new BranchFinder([])
  const findBranch = mock.method(branchFinder, 'findByName')
  const pullRequestFinder = new PullRequestFinder([])
  const findPullRequests = mock.method(pullRequestFinder, 'findByPackageName')
  const update = mock.fn<PackageUpdater['update']>(async () => {
    events.push('update package')
  })
  const create = mock.fn<PullRequestCreator['create']>(async () => {
    events.push('create pull request')
    return await createdPullRequest
  })
  const close = mock.fn<PullRequestsCloser['close']>(async () => {
    events.push('close outdated pull requests')
  })
  const dependencies = {
    git: new Git(terminal),
    packageManager: new Npm(terminal),
    branchFinder,
    pullRequestFinder,
    commitMessageCreator: new CommitMessageCreator('Update {{{packageName}}} to {{{newVersion}}}'),
    packageUpdater: { update } as unknown as PackageUpdater,
    pullRequestCreator: { create } as unknown as PullRequestCreator,
    pullRequestsCloser: { close } as unknown as PullRequestsCloser
  }

  return { dependencies, events, findBranch, findPullRequests, update, create, close, run }
}

for (const strategy of Object.values(OutdatedPullRequestStrategy)) {
  await describe(strategy, async () => {
    await it('skips an update if the target branch already exists on the remote', async (context) => {
      const { dependencies, events, findBranch, findPullRequests } = setup(context)
      findBranch.mock.mockImplementation(() => ({
        name: branchName,
        commit: { sha: 'sha', url: 'https://api.github.com/repos/example/project/commits/sha' },
        protected: false
      }))

      assert.deepEqual(await createOutdatedPackageProcessor(strategy, dependencies).process(outdatedPackage), { status: 'skipped', outdatedPackage })
      assert.deepEqual(findBranch.mock.calls.map(call => call.arguments), [[branchName]])
      assert.equal(findPullRequests.mock.callCount(), 0)
      assert.deepEqual(events, [])
    })

    await it('creates a pull request from the committed package files and restores the local branch', async (context) => {
      const { dependencies, events, update, create, close } = setup(context)

      assert.deepEqual(await createOutdatedPackageProcessor(strategy, dependencies).process(outdatedPackage), { status: 'created', outdatedPackage })
      assert.deepEqual(update.mock.calls.map(call => call.arguments), [[outdatedPackage]])
      assert.deepEqual(create.mock.calls.map(call => call.arguments), [[{ outdatedPackage, branchName }]])
      assert.deepEqual(events, [
        `git checkout -b ${branchName}`,
        'update package',
        'git add package.json package-lock.json',
        'git commit --message Update example to 2.0.0',
        `git push origin ${branchName}`,
        'create pull request',
        ...(strategy === OutdatedPullRequestStrategy.Recreate ? ['close outdated pull requests'] : []),
        ...rollback
      ])
      assert.equal(close.mock.callCount(), strategy === OutdatedPullRequestStrategy.Recreate ? 1 : 0)
    })

    await it('reports a failed update and cleans up without pushing or creating a pull request', async (context) => {
      const { dependencies, events, update } = setup(context)
      const error = new Error('installation failed')
      update.mock.mockImplementation(async () => { throw error })

      assert.deepEqual(await createOutdatedPackageProcessor(strategy, dependencies).process(outdatedPackage), { status: 'failed', outdatedPackage, error })
      assert.deepEqual(events, [`git checkout -b ${branchName}`, ...rollback])
    })
  })
}

await it('Recreate closes matching outdated pull requests after creating the replacement', async (context) => {
  const { dependencies, events, findPullRequests, close } = setup(context)
  findPullRequests.mock.mockImplementation(() => [existingPullRequest])

  assert.deepEqual(await createOutdatedPackageProcessor(OutdatedPullRequestStrategy.Recreate, dependencies).process(outdatedPackage), { status: 'created', outdatedPackage })
  assert.deepEqual(findPullRequests.mock.calls.map(call => call.arguments), [[outdatedPackage.name]])
  assert.deepEqual(close.mock.calls.map(call => call.arguments), [[[existingPullRequest]]])
  assert.deepEqual(events.slice(-5), ['create pull request', 'close outdated pull requests', ...rollback])
})

await it('cleans up and propagates an error if opening the pull request fails', async (context) => {
  const { dependencies, create, close, run } = setup(context)
  const error = new Error('PR creation failed')
  create.mock.mockImplementation(async () => { throw error })

  await assert.rejects(createOutdatedPackageProcessor(OutdatedPullRequestStrategy.Recreate, dependencies).process(outdatedPackage), error)
  assert.equal(close.mock.callCount(), 0)
  assert.deepEqual(run.mock.calls.slice(-3).map(({ arguments: args }) => args.join(' ')), rollback)
})

await it('leaves the original checkout alone if the temporary branch cannot be created', async (context) => {
  const { dependencies, run, update } = setup(context)
  const error = new Error('branch creation failed')
  run.mock.mockImplementation(async () => { throw error })

  await assert.rejects(createOutdatedPackageProcessor(OutdatedPullRequestStrategy.Create, dependencies).process(outdatedPackage), error)
  assert.equal(update.mock.callCount(), 0)
  assert.deepEqual(run.mock.calls.map(({ arguments: args }) => args), [['git', 'checkout', '-b', branchName]])
})

await it('Skip leaves an existing outdated pull request alone', async (context) => {
  const { dependencies, events, findPullRequests } = setup(context)
  findPullRequests.mock.mockImplementation(() => [existingPullRequest])

  assert.deepEqual(await createOutdatedPackageProcessor(OutdatedPullRequestStrategy.Skip, dependencies).process(outdatedPackage), { status: 'skipped', outdatedPackage })
  assert.deepEqual(findPullRequests.mock.calls.map(call => call.arguments), [[outdatedPackage.name]])
  assert.deepEqual(events, [])
})
