import assert from 'node:assert/strict'
import {
  describe,
  it,
  mock,
  type TestContext
} from 'node:test'
import type { OutdatedPackage } from '../core/OutdatedPackage.js'
import type { PackageUpdateGroup } from '../core/PackageUpdateGroup.js'
import { createBranchName } from '../git/createBranchName.js'
import { createGroupBranchName } from '../git/createGroupBranchName.js'
import type {
  Branch,
  CreatedPullRequest,
  PullRequest
} from '../github/GitHub.js'
import { createMetadataSection } from '../github/pull-request/creator/createMetadataSection.js'
import { identifyUpdatePullRequests } from '../github/pull-request/finder/identifyUpdatePullRequests.js'
import { DependencyType } from '../package-json/DependencyType.js'
import { parseSemVer } from '../semver/parseSemVer.js'
import { SemVerLevel } from '../semver/SemVerLevel.js'
import type { runCommand } from '../terminal/runCommand.js'
import { processOutdatedGroup } from './processOutdatedGroup.js'
import { processOutdatedPackage, type ProcessOutdatedPackageDependencies } from './processOutdatedPackage.js'
import { OutdatedPullRequestStrategy } from './OutdatedPullRequestStrategy.js'

const run = mock.fn<typeof runCommand>()
mock.module('execa', {
  namedExports: {
    execa: async (command: string, args: string[]) => ({ stdout: await run(command, ...args) })
  }
})
const { Git } = await import('../git/Git.js')
const { Npm } = await import('../package-manager/npm/Npm.js')

const outdatedPackage: OutdatedPackage = {
  name: 'example',
  currentVersion: parseSemVer('1.0.0'),
  newVersion: parseSemVer('2.0.0'),
  level: SemVerLevel.Major,
  dependencyType: DependencyType.Dependencies
}
const branchName = 'npm-update-package/example-2.0.0'
const openUpdate = (number: number, update: OutdatedPackage | PackageUpdateGroup, shouldIncludeHash = false): PullRequest => {
  const ref = 'packages' in update ? createGroupBranchName(update, shouldIncludeHash) : createBranchName(update, shouldIncludeHash)
  return {
    number,
    base: { repo: { id: 1 } },
    head: { repo: { id: 1 }, ref },
    labels: [],
    body: createMetadataSection(update)
  } as unknown as PullRequest
}
const existingPullRequest = openUpdate(1, {
  ...outdatedPackage, newVersion: parseSemVer('1.1.0'), level: SemVerLevel.Minor
})
const createdPullRequest = { html_url: 'https://github.com/example/project/pull/2' } as CreatedPullRequest
const rollback = [
  'git checkout package.json package-lock.json',
  'git checkout -',
  `git branch -D ${branchName}`
]

const setup = ({ mock }: TestContext) => {
  const events: string[] = []
  run.mock.resetCalls()
  run.mock.mockImplementation(async (...args) => {
    events.push(args.join(' '))
    return ''
  })
  const update = mock.fn<(outdatedPackage: OutdatedPackage) => Promise<void>>(async () => {
    events.push('update package')
  })
  const create = mock.fn<ProcessOutdatedPackageDependencies['createPullRequest']>(async () => {
    events.push('create pull request')
    return await createdPullRequest
  })
  const close = mock.fn<ProcessOutdatedPackageDependencies['closePullRequests']>(async () => {
    events.push('close outdated pull requests')
  })
  const dependencies = {
    git: new Git(),
    packageManager: new Npm(),
    branches: [] as Branch[],
    pullRequests: identifyUpdatePullRequests([]),
    updateDependency: update,
    createPullRequest: create,
    closePullRequests: close
  }

  return { dependencies, events, update, create, close, run }
}

for (const strategy of Object.values(OutdatedPullRequestStrategy)) {
  await describe(strategy, async () => {
    await it('skips an update if both possible branch names are occupied', async (context) => {
      const { dependencies, events } = setup(context)
      dependencies.branches.push({
        name: branchName,
        commit: { sha: 'sha', url: 'https://api.github.com/repos/example/project/commits/sha' },
        protected: false
      }, { name: createBranchName(outdatedPackage, true) } as Branch)

      assert.deepEqual(await processOutdatedPackage(outdatedPackage, strategy, dependencies), { status: 'skipped', outdatedPackage })
      assert.deepEqual(events, [])
    })

    await it('creates a pull request from the committed package files and restores the local branch', async (context) => {
      const { dependencies, events, update, create, close } = setup(context)

      assert.deepEqual(await processOutdatedPackage(outdatedPackage, strategy, dependencies), { status: 'created', outdatedPackage })
      assert.deepEqual(update.mock.calls.map(call => call.arguments), [[outdatedPackage]])
      assert.deepEqual(create.mock.calls.map(call => call.arguments), [[{ outdatedPackage, branchName }]])
      assert.deepEqual(events, [
        `git checkout -b ${branchName}`,
        'update package',
        'git add package.json package-lock.json',
        'git commit --message Update dependency example to v2',
        `git push origin ${branchName}`,
        'create pull request',
        ...(strategy === OutdatedPullRequestStrategy.Replace ? ['close outdated pull requests'] : []),
        ...rollback
      ])
      assert.equal(close.mock.callCount(), strategy === OutdatedPullRequestStrategy.Replace ? 1 : 0)
    })

    await it('reports a failed update and cleans up without pushing or creating a pull request', async (context) => {
      const { dependencies, events, update } = setup(context)
      const error = new Error('installation failed')
      update.mock.mockImplementation(async () => { throw error })

      assert.deepEqual(await processOutdatedPackage(outdatedPackage, strategy, dependencies), { status: 'failed', outdatedPackage, error })
      assert.deepEqual(events, [`git checkout -b ${branchName}`, ...rollback])
    })
  })
}

await it('Replace closes matching outdated pull requests after creating the replacement', async (context) => {
  const { dependencies, events, close } = setup(context)
  dependencies.pullRequests = identifyUpdatePullRequests([existingPullRequest])

  assert.deepEqual(await processOutdatedPackage(outdatedPackage, OutdatedPullRequestStrategy.Replace, dependencies), { status: 'created', outdatedPackage })
  assert.deepEqual(close.mock.calls.map(call => call.arguments), [[[existingPullRequest]]])
  assert.deepEqual(events.slice(-5), ['create pull request', 'close outdated pull requests', ...rollback])
})

await it('cleans up and propagates an error if opening the pull request fails', async (context) => {
  const { dependencies, create, close, run } = setup(context)
  const error = new Error('PR creation failed')
  create.mock.mockImplementation(async () => { throw error })

  await assert.rejects(processOutdatedPackage(outdatedPackage, OutdatedPullRequestStrategy.Replace, dependencies), error)
  assert.equal(close.mock.callCount(), 0)
  assert.deepEqual(run.mock.calls.slice(-3).map(({ arguments: args }) => args.join(' ')), rollback)
})

await it('leaves the original checkout alone if the temporary branch cannot be created', async (context) => {
  const { dependencies, run, update } = setup(context)
  const error = new Error('branch creation failed')
  run.mock.mockImplementation(async () => { throw error })

  await assert.rejects(processOutdatedPackage(outdatedPackage, OutdatedPullRequestStrategy.Keep, dependencies), error)
  assert.equal(update.mock.callCount(), 0)
  assert.deepEqual(run.mock.calls.map(({ arguments: args }) => args), [['git', 'checkout', '-b', branchName]])
})

await it('Skip leaves an existing outdated pull request alone', async (context) => {
  const { dependencies, events } = setup(context)
  dependencies.pullRequests = identifyUpdatePullRequests([existingPullRequest])

  assert.deepEqual(await processOutdatedPackage(outdatedPackage, OutdatedPullRequestStrategy.Skip, dependencies), { status: 'skipped', outdatedPackage })
  assert.deepEqual(events, [])
})

const group: PackageUpdateGroup = {
  name: 'Related dependencies',
  packages: [outdatedPackage, { ...outdatedPackage, name: 'related' }]
}

await it('cleans up a group if updating it fails and reports every member as failed', async context => {
  const { dependencies, events } = setup(context)
  const error = new Error('group installation failed')
  const groupBranch = createGroupBranchName(group)
  const results = await processOutdatedGroup(group, OutdatedPullRequestStrategy.Keep, dependencies, async () => { throw error })
  assert.deepEqual(results, group.packages.map(outdatedPackage => ({ status: 'failed', outdatedPackage, error })))
  assert.deepEqual(events, [
    `git checkout -b ${groupBranch}`,
    'git checkout package.json package-lock.json',
    'git checkout -',
    `git branch -D ${groupBranch}`
  ])
})

await it('skips a group if a matching branch or an open update already exists', async context => {
  const { dependencies, events, update } = setup(context)
  const [first, second] = group.packages
  assert.ok(second)
  const groupBranch = createGroupBranchName({ ...group, packages: [second, first] })
  assert.equal(groupBranch, createGroupBranchName(group))
  dependencies.branches.push({ name: groupBranch } as Branch, { name: createGroupBranchName(group, true) } as Branch)
  const skipped = group.packages.map(outdatedPackage => ({ status: 'skipped', outdatedPackage }))
  assert.deepEqual(await processOutdatedGroup(group, OutdatedPullRequestStrategy.Keep, dependencies, async () => {
    await update(first)
  }), skipped)
  dependencies.branches.length = 0
  dependencies.pullRequests = identifyUpdatePullRequests([existingPullRequest])
  assert.deepEqual(await processOutdatedGroup(group, OutdatedPullRequestStrategy.Skip, dependencies, async () => {
    await update(first)
  }), skipped)
  assert.deepEqual(events, [])
})

await it('replaces open updates only when all their packages are covered', async context => {
  const { dependencies, close } = setup(context)
  const [first, second] = group.packages
  assert.ok(second)
  const fullGroup = openUpdate(2, { ...group, name: 'Previous group' })
  const otherGroup = openUpdate(3, { name: 'Other group', packages: [first, { ...second, name: 'other-package' }] })
  const fork = { ...existingPullRequest, head: { ...existingPullRequest.head, repo: { id: 2 } } } as PullRequest
  const manual = { ...existingPullRequest, head: { ...existingPullRequest.head, ref: 'npm-update-package/manual' } }
  dependencies.pullRequests = identifyUpdatePullRequests([existingPullRequest, fullGroup, otherGroup, fork, manual])
  await processOutdatedGroup(group, OutdatedPullRequestStrategy.Replace, dependencies, async () => {})
  assert.deepEqual(close.mock.calls.map(call => call.arguments), [[[existingPullRequest, fullGroup]]])
  close.mock.resetCalls()
  await processOutdatedPackage(first, OutdatedPullRequestStrategy.Replace, dependencies)
  assert.deepEqual(close.mock.calls.map(call => call.arguments), [[[existingPullRequest]]])
})

await it('uses a hash when separate groups need the same branch and skips an equivalent open update', async context => {
  const { dependencies, create, update } = setup(context)
  const createdBranches = new Set<string>()
  const otherGroup = { ...group, name: 'related-dependencies' }
  const strategy = OutdatedPullRequestStrategy.Keep
  const apply = async () => { await update(outdatedPackage) }

  await processOutdatedGroup(group, strategy, dependencies, apply, createdBranches)
  await processOutdatedGroup(otherGroup, strategy, dependencies, apply, createdBranches)
  assert.deepEqual(create.mock.calls.map(call => call.arguments), [
    [{ group, branchName: createGroupBranchName(group) }],
    [{ group: otherGroup, branchName: createGroupBranchName(otherGroup, true) }]
  ])

  dependencies.pullRequests = identifyUpdatePullRequests([openUpdate(2, otherGroup, true)])
  const result = await processOutdatedGroup(otherGroup, strategy, dependencies, apply)
  assert.deepEqual(result, otherGroup.packages.map(outdatedPackage => ({ status: 'skipped', outdatedPackage })))
  assert.equal(update.mock.callCount(), 2)
})

await it('uses a hash for a newer update when the readable branch is already open', async context => {
  const { dependencies, create } = setup(context)
  const [first, second] = group.packages
  assert.ok(second)
  dependencies.branches.push({ name: createGroupBranchName(group) } as Branch)
  dependencies.pullRequests = identifyUpdatePullRequests([
    openUpdate(2, { ...group, packages: [first] }),
    openUpdate(3, group, true),
    existingPullRequest
  ])
  const newerGroup: PackageUpdateGroup = {
    ...group,
    packages: [{ ...first, newVersion: parseSemVer('3.0.0') }, second]
  }

  await processOutdatedGroup(newerGroup, OutdatedPullRequestStrategy.Keep, dependencies, async () => {})
  assert.deepEqual(create.mock.calls.map(call => call.arguments), [
    [{ group: newerGroup, branchName: createGroupBranchName(newerGroup, true) }]
  ])
})

await it('recognizes an unlabeled individual update on its hashed branch', async context => {
  const { dependencies, update } = setup(context)
  dependencies.pullRequests = identifyUpdatePullRequests([openUpdate(2, outdatedPackage, true)])
  const result = await processOutdatedPackage(outdatedPackage, OutdatedPullRequestStrategy.Keep, dependencies)
  assert.deepEqual(result, { status: 'skipped', outdatedPackage })
  assert.equal(update.mock.callCount(), 0)
})

await it('uses a hash when another branch occupies the flat individual update name', async context => {
  const { dependencies, create } = setup(context)
  dependencies.branches.push({ name: branchName } as Branch)
  await processOutdatedPackage(outdatedPackage, OutdatedPullRequestStrategy.Keep, dependencies)
  assert.deepEqual(create.mock.calls.map(call => call.arguments), [
    [{ outdatedPackage, branchName: createBranchName(outdatedPackage, true) }]
  ])
})

await it('fails an oversized group before updating dependencies or pushing a branch', async context => {
  const { dependencies, events, create } = setup(context)
  const largeGroup: PackageUpdateGroup = {
    name: 'large',
    packages: [outdatedPackage, ...Array.from({ length: 600 }, (_, index) => ({ ...outdatedPackage, name: `pkg-${index}` }))]
  }
  const apply = context.mock.fn(async () => {})
  const results = await processOutdatedGroup(largeGroup, OutdatedPullRequestStrategy.Keep, dependencies, apply)
  assert.ok(results.every(result => result.status === 'failed'))
  assert.equal(apply.mock.callCount(), 0)
  assert.equal(create.mock.callCount(), 0)
  assert.ok(events.every(event => !event.startsWith('git push')))
})
