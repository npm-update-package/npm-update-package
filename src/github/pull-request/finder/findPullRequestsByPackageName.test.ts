import assert from 'node:assert/strict'
import { it } from 'node:test'
import type { PullRequest } from '../../GitHub.js'
import { findPullRequestsByPackageName } from './findPullRequestsByPackageName.js'
import { identifyUpdatePullRequests } from './identifyUpdatePullRequests.js'

const pkg = { name: '@scope/foo', currentVersion: '1.0.0', newVersion: '2.0.0', level: 'major' }
const branch = 'npm-update-package/scope-foo-2.0.0'
const body = (packages: Array<typeof pkg>, groupName?: string): string =>
  `<div id="npm-update-package-metadata">\n\n\`\`\`json\n${JSON.stringify({ version: '1.0.0', packages, groupName })}\n\`\`\`\n\n</div>`

const request = {
  base: { repo: { id: 1 } },
  head: { repo: { id: 1 }, ref: branch },
  labels: [{ name: 'npm-update-package' }],
  body: body([pkg])
}

await it('finds updates in repository order regardless of their labels', () => {
  const pullRequests = [
    request,
    { ...request, labels: [] },
    { ...request, labels: [{ name: 'dependencies' }] },
    { ...request, head: { repo: { id: 1 }, ref: 'npm-update-package/bar-2.0.0' }, body: body([{ ...pkg, name: 'bar' }]) }
  ] as unknown as PullRequest[]
  const updates = identifyUpdatePullRequests(pullRequests)
  assert.equal(updates.length, 4)
  assert.deepEqual(findPullRequestsByPackageName(updates, pkg.name), pullRequests.slice(0, 3))
})

await it('ignores forks, deleted repositories and branches inconsistent with the metadata even with the default label', () => {
  const candidates = [
    { repo: { id: 2 }, ref: branch },
    // eslint-disable-next-line unicorn/no-null -- GitHub can return a deleted head repository.
    { repo: null, ref: branch },
    { repo: { id: 1 }, ref: 'manual' },
    { repo: { id: 1 }, ref: 'npm-update-package/manual' },
    { repo: { id: 1 }, ref: 'npm-update-package/scope-foo-3.0.0' },
    { repo: { id: 1 }, ref: `${branch}--badcafe` }
  ].map(head => ({ ...request, head })) as unknown as PullRequest[]
  assert.deepEqual(identifyUpdatePullRequests(candidates), [])
})

await it('skips missing or damaged metadata without interrupting the remaining PRs', () => {
  const invalid = [
    // eslint-disable-next-line unicorn/no-null -- GitHub uses null for an absent body.
    null,
    'No metadata',
    request.body.replace('{', '{broken'),
    body([]),
    body([pkg, pkg], 'Group'),
    body([pkg, { ...pkg, name: 'bar' }]),
    body([pkg], ' '),
    body([{ ...pkg, name: '' }]),
    body([{ ...pkg, currentVersion: 'unknown' }]),
    body([{ ...pkg, newVersion: 'unknown' }])
  ]
  const pullRequests = [
    ...invalid.map(value => ({ ...request, body: value })),
    request
  ] as unknown as PullRequest[]
  assert.deepEqual(identifyUpdatePullRequests(pullRequests).map(update => update.pullRequest), [request])
})
