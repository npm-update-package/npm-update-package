import assert from 'node:assert'
import {
  describe,
  it
} from 'node:test'
import type { PullRequest } from '../../GitHub.js'
import { findPullRequestsByPackageName } from './findPullRequestsByPackageName.js'

await describe('findPullRequestsByPackageName', async () => {
  await it('returns pull requests for specified package', () => {
    const expected = [
      {
        labels: [
          {
            name: 'npm-update-package'
          }
        ],
        body: `<div id="npm-update-package-metadata">

\`\`\`json
{
"version": "1.0.0",
"packages": [
  {
    "name": "@npm-update-package/foo",
    "currentVersion": "1.0.0",
    "newVersion": "2.0.0",
    "level": "major"
  }
]
}
\`\`\`

</div>`
      }
    ] as unknown as PullRequest[]
    const pullRequests = [
      ...expected,
      { ...expected[0], labels: [] },
      { ...expected[0], labels: [{ name: 'dependencies' }] },
      {
        labels: [
          {
            name: 'npm-update-package'
          }
        ],
        body: `<div id="npm-update-package-metadata">

\`\`\`json
{
"version": "1.0.0",
"packages": [
  {
    "name": "@npm-update-package/bar",
    "currentVersion": "1.0.0",
    "newVersion": "2.0.0",
    "level": "major"
  }
]
}
\`\`\`

</div>`
      },
      {
        labels: [
          {
            name: 'npm-update-package'
          }
        ],
        body: ''
      },
      {
        labels: [
          {
            name: 'npm-update-package'
          }
        ],
        // eslint-disable-next-line unicorn/no-null
        body: null
      },
      {
        labels: [],
        // eslint-disable-next-line unicorn/no-null
        body: null
      }
    ] as unknown as PullRequest[]

    const actual = findPullRequestsByPackageName(pullRequests, '@npm-update-package/foo')

    assert.deepStrictEqual(actual, expected)
  })
})
