import assert from 'node:assert/strict'
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import process from 'node:process'
import { it } from 'node:test'
import type { OutdatedPackage } from '../../../core/OutdatedPackage.js'
import { DependencyType } from '../../../package-json/DependencyType.js'
import { parseSemVer } from '../../../semver/parseSemVer.js'
import { SemVerLevel } from '../../../semver/SemVerLevel.js'
import type { CreatedPullRequest, GitHub } from '../../GitHub.js'
import { createPullRequest } from './createPullRequest.js'

await it('creates the pull request before applying labels, assignees, and reviewers', async context => {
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
  const installedPackage = path.join(directory, 'node_modules', outdatedPackage.name)
  await mkdir(installedPackage, { recursive: true })
  await writeFile(path.join(installedPackage, 'package.json'), JSON.stringify({ name: outdatedPackage.name, version: '2.0.0' }))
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
  const options = {
    additionalLabels: ['dependencies'],
    assignees: ['alice'],
    assigneesSampleSize: 1,
    draftPr: true,
    fetchInterval: 0,
    fetchReleaseNotes: false,
    prBodyGithubHost: 'github.com',
    prTitle: 'Update {{{packageName}}} to v{{{newVersion}}}',
    reviewers: ['bob'],
    reviewersSampleSize: 1
  }
  const gitRepo = { owner: 'octocat', name: 'project' }
  const repository = { owner: gitRepo.owner, repo: gitRepo.name }
  const packageManager = { getVersions: mock.fn(async () => []) }
  const branchName = 'update-example'

  const result = await createPullRequest(
    { options, github, gitRepo, baseBranch: 'main', packageManager },
    { outdatedPackage, branchName }
  )

  assert.equal(result, pullRequest)
  assert.deepEqual(events, ['create', 'labels', 'assignees', 'reviewers'])
  const request = github.createPullRequest.mock.calls[0]?.arguments[0]
  assert.ok(request)
  const { body, ...attributes } = request
  assert.match(body, /This PR updates these packages:/)
  assert.deepEqual(attributes, {
    ...repository,
    baseBranch: 'main',
    headBranch: branchName,
    title: 'Update @npm-update-package/example to v2.0.0',
    draft: true
  })
  assert.deepEqual(github.addLabels.mock.calls[0]?.arguments, [{
    ...repository,
    issueNumber: 1,
    labels: ['npm-update-package', 'dependencies']
  }])
  assert.deepEqual(github.addAssignees.mock.calls[0]?.arguments, [{
    ...repository,
    issueNumber: 1,
    assignees: ['alice']
  }])
  assert.deepEqual(github.requestReviewers.mock.calls[0]?.arguments, [{
    ...repository,
    pullNumber: 1,
    reviewers: ['bob']
  }])
})
