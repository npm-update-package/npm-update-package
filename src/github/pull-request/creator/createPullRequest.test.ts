import assert from 'node:assert/strict'
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import process from 'node:process'
import { describe, it } from 'node:test'
import type { OutdatedPackage } from '../../../core/OutdatedPackage.js'
import { DependencyType } from '../../../package-json/DependencyType.js'
import { parseSemVer } from '../../../semver/parseSemVer.js'
import { SemVerLevel } from '../../../semver/SemVerLevel.js'
import type { CreatedPullRequest, GitHub } from '../../GitHub.js'
import { extractPullRequestMetadata } from '../metadata/extractPullRequestMetadata.js'
import { createPullRequest, type CreatePullRequestParams } from './createPullRequest.js'

await describe('createPullRequest', async () => {
  const cases = [
    { title: 'keeps distinct case-sensitive logins in order after stripping a leading @', isGrouped: false },
    { title: 'samples assignees and reviewers when configured', isGrouped: false, size: 1 },
    { title: 'samples distinct users even when the size exceeds the unique count', isGrouped: false, size: 8 },
    { title: 'skips assignment and review requests when no logins remain', isGrouped: false, empty: true },
    { title: 'includes all group members in a single pull request', isGrouped: true }
  ]
  for (const { title, isGrouped, size, empty } of cases) {
    await it(title, async context => {
      const { mock } = context
      const outdatedPackage: OutdatedPackage = {
        name: '@npm-update-package/example',
        currentVersion: parseSemVer('1.0.0'),
        newVersion: parseSemVer('2.0.0'),
        level: SemVerLevel.Major,
        dependencyType: DependencyType.Dependencies
      }
      const originalDirectory = process.cwd()
      const directory = await mkdtemp(path.join(tmpdir(), 'npm-update-package-create-pr-'))
      context.after(async () => {
        process.chdir(originalDirectory)
        await rm(directory, { recursive: true, force: true })
      })
      const relatedPackage = { ...outdatedPackage, name: 'related-package' }
      const packages = isGrouped ? [outdatedPackage, relatedPackage] : [outdatedPackage]
      for (const { name } of packages) {
        const installedPackage = path.join(directory, 'node_modules', name)
        await mkdir(installedPackage, { recursive: true })
        await writeFile(path.join(installedPackage, 'package.json'), JSON.stringify({ name, version: '2.0.0' }))
      }
      process.chdir(directory)

      const events: string[] = []
      const pullRequest = { number: 1 } as CreatedPullRequest
      const github = {
        createPullRequest: mock.fn<GitHub['createPullRequest']>(async () => {
          events.push('create')
          return pullRequest
        }),
        addLabels: mock.fn<GitHub['addLabels']>(async () => { events.push('labels') }),
        addAssignees: mock.fn<GitHub['addAssignees']>(async () => { events.push('assignees') }),
        requestReviewers: mock.fn<GitHub['requestReviewers']>(async () => { events.push('reviewers') })
      }
      const assignees = ['alice', 'ALICE', 'bob']
      const reviewers = ['Carol', 'alice', 'carol']
      const options = {
        labels: ['dependencies'],
        assignees: empty ? ['', '@'] : ['@alice', 'alice', 'alice', '', 'ALICE', '@bob'],
        draftPr: true,
        fetchChangeLogs: false,
        prBodyGithubHost: 'github.com',
        reviewers: empty ? ['@'] : ['Carol', '@', '@alice', 'carol', 'alice'],
        ...(size !== undefined && { assigneesSampleSize: size, reviewersSampleSize: size })
      }
      const gitRepo = { owner: 'octocat', name: 'project' }
      const repository = { owner: gitRepo.owner, repo: gitRepo.name }
      const packageManager = { getVersions: mock.fn(async () => []) }
      const branchName = 'update-example'
      const params: CreatePullRequestParams = isGrouped
        ? { group: { name: 'Related dependencies', packages: [outdatedPackage, relatedPackage] }, branchName }
        : { outdatedPackage, branchName }

      const result = await createPullRequest(
        { options, github, gitRepo, baseBranch: 'main', packageManager },
        params
      )

      assert.equal(result, pullRequest)
      if (empty) {
        assert.deepEqual(events, ['create', 'labels'])
        return
      }
      assert.deepEqual(events, ['create', 'labels', 'assignees', 'reviewers'])
      const request = github.createPullRequest.mock.calls[0]?.arguments[0]
      assert.ok(request)
      const { body, ...attributes } = request
      assert.match(body, /This PR updates these packages:/)
      assert.deepEqual(extractPullRequestMetadata(body)?.packages.map(({ name }) => name), packages.map(({ name }) => name))
      if (isGrouped) {
        assert.equal(extractPullRequestMetadata(body)?.groupName, 'Related dependencies')
        assert.match(body, /## related-package\n\n### Package diffs/)
      }
      assert.deepEqual(attributes, {
        ...repository,
        baseBranch: 'main',
        headBranch: branchName,
        title: isGrouped ? 'Update Related dependencies to v2' : 'Update dependency @npm-update-package/example to v2',
        draft: true
      })
      assert.deepEqual(github.addLabels.mock.calls[0]?.arguments, [{
        ...repository,
        issueNumber: 1,
        labels: ['dependencies']
      }])
      const assigneeRequest = github.addAssignees.mock.calls[0]?.arguments[0]
      const reviewerRequest = github.requestReviewers.mock.calls[0]?.arguments[0]
      assert.ok(assigneeRequest)
      assert.ok(reviewerRequest)
      const { assignees: actualAssignees, ...issue } = assigneeRequest
      const { reviewers: actualReviewers, ...pull } = reviewerRequest
      assert.deepEqual(issue, { ...repository, issueNumber: 1 })
      assert.deepEqual(pull, { ...repository, pullNumber: 1 })

      if (size === undefined) {
        assert.deepEqual(actualAssignees, assignees)
        assert.deepEqual(actualReviewers, reviewers)
      } else if (size > assignees.length) {
        assert.deepEqual(new Set(actualAssignees), new Set(assignees))
        assert.deepEqual(new Set(actualReviewers), new Set(reviewers))
        assert.equal(actualAssignees.length, assignees.length)
        assert.equal(actualReviewers.length, reviewers.length)
      } else {
        assert.equal(actualAssignees.length, size)
        assert.equal(actualReviewers.length, size)
        assert.ok(actualAssignees.every(candidate => assignees.includes(candidate)))
        assert.ok(actualReviewers.every(candidate => reviewers.includes(candidate)))
      }
    })
  }
})
