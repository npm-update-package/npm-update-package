import assert from 'node:assert'
import {
  describe,
  it
} from 'node:test'
import { each } from 'test-each'
import { parseGitRepository } from './parseGitRepository.js'

await describe('parseGitRepository', async () => {
  await describe('repository references', async () => {
    await describe('returns parsed details for a supported reference', () => {
      const inputs: Array<{
        repository: string
        expected: {
          url: string
          owner: string
          name: string
          isGitHub: boolean
        }
      }> = [
        {
          repository: 'npm-update-package/example',
          expected: {
            url: 'https://github.com/npm-update-package/example',
            owner: 'npm-update-package',
            name: 'example',
            isGitHub: true
          }
        },
        {
          repository: 'github:npm-update-package/example',
          expected: {
            url: 'https://github.com/npm-update-package/example',
            owner: 'npm-update-package',
            name: 'example',
            isGitHub: true
          }
        },
        {
          repository: 'https://github.com/npm-update-package/example',
          expected: {
            url: 'https://github.com/npm-update-package/example',
            owner: 'npm-update-package',
            name: 'example',
            isGitHub: true
          }
        },
        {
          repository: 'https://github.com/npm-update-package/example.git',
          expected: {
            url: 'https://github.com/npm-update-package/example',
            owner: 'npm-update-package',
            name: 'example',
            isGitHub: true
          }
        },
        {
          repository: 'git://github.com/npm-update-package/example',
          expected: {
            url: 'https://github.com/npm-update-package/example',
            owner: 'npm-update-package',
            name: 'example',
            isGitHub: true
          }
        },
        {
          repository: 'git://github.com/npm-update-package/example.git',
          expected: {
            url: 'https://github.com/npm-update-package/example',
            owner: 'npm-update-package',
            name: 'example',
            isGitHub: true
          }
        },
        {
          repository: 'git+https://github.com/npm-update-package/example',
          expected: {
            url: 'https://github.com/npm-update-package/example',
            owner: 'npm-update-package',
            name: 'example',
            isGitHub: true
          }
        },
        {
          repository: 'git+https://github.com/npm-update-package/example.git',
          expected: {
            url: 'https://github.com/npm-update-package/example',
            owner: 'npm-update-package',
            name: 'example',
            isGitHub: true
          }
        },
        {
          repository: 'git+ssh://github.com/npm-update-package/example',
          expected: {
            url: 'https://github.com/npm-update-package/example',
            owner: 'npm-update-package',
            name: 'example',
            isGitHub: true
          }
        },
        {
          repository: 'git+ssh://github.com/npm-update-package/example.git',
          expected: {
            url: 'https://github.com/npm-update-package/example',
            owner: 'npm-update-package',
            name: 'example',
            isGitHub: true
          }
        },
        {
          repository: 'git@github.com:npm-update-package/example',
          expected: {
            url: 'https://github.com/npm-update-package/example',
            owner: 'npm-update-package',
            name: 'example',
            isGitHub: true
          }
        },
        {
          repository: 'git@github.com:npm-update-package/example.git',
          expected: {
            url: 'https://github.com/npm-update-package/example',
            owner: 'npm-update-package',
            name: 'example',
            isGitHub: true
          }
        },
        {
          repository: 'https://git.test/npm-update-package/example',
          expected: {
            url: 'https://git.test/npm-update-package/example',
            owner: 'npm-update-package',
            name: 'example',
            isGitHub: false
          }
        },
        {
          repository: 'https://git.test/npm-update-package/example.git',
          expected: {
            url: 'https://git.test/npm-update-package/example',
            owner: 'npm-update-package',
            name: 'example',
            isGitHub: false
          }
        },
        {
          repository: 'git://git.test/npm-update-package/example',
          expected: {
            url: 'https://git.test/npm-update-package/example',
            owner: 'npm-update-package',
            name: 'example',
            isGitHub: false
          }
        },
        {
          repository: 'git://git.test/npm-update-package/example.git',
          expected: {
            url: 'https://git.test/npm-update-package/example',
            owner: 'npm-update-package',
            name: 'example',
            isGitHub: false
          }
        },
        {
          repository: 'git+https://git.test/npm-update-package/example',
          expected: {
            url: 'https://git.test/npm-update-package/example',
            owner: 'npm-update-package',
            name: 'example',
            isGitHub: false
          }
        },
        {
          repository: 'git+https://git.test/npm-update-package/example.git',
          expected: {
            url: 'https://git.test/npm-update-package/example',
            owner: 'npm-update-package',
            name: 'example',
            isGitHub: false
          }
        },
        {
          repository: 'git+ssh://git.test/npm-update-package/example',
          expected: {
            url: 'https://git.test/npm-update-package/example',
            owner: 'npm-update-package',
            name: 'example',
            isGitHub: false
          }
        },
        {
          repository: 'git+ssh://git.test/npm-update-package/example.git',
          expected: {
            url: 'https://git.test/npm-update-package/example',
            owner: 'npm-update-package',
            name: 'example',
            isGitHub: false
          }
        },
        {
          repository: 'git@git.test:npm-update-package/example',
          expected: {
            url: 'https://git.test/npm-update-package/example',
            owner: 'npm-update-package',
            name: 'example',
            isGitHub: false
          }
        },
        {
          repository: 'git@git.test:npm-update-package/example.git',
          expected: {
            url: 'https://git.test/npm-update-package/example',
            owner: 'npm-update-package',
            name: 'example',
            isGitHub: false
          }
        }
      ]
      each(inputs, ({ title }, { repository, expected }) => {
        void it(title, () => {
          const actual = parseGitRepository(repository)

          assert.ok(actual)
          assert.strictEqual(actual.url.toString(), expected.url)
          assert.strictEqual(actual.owner, expected.owner)
          assert.strictEqual(actual.name, expected.name)
          assert.strictEqual(actual.isGitHub, expected.isGitHub)
        })
      })
    })

    await describe('returns undefined if repository is invalid', () => {
      const inputs: string[] = [
        '',
        'gist:npm-update-package/example',
        'bitbucket:npm-update-package/example',
        'gitlab:npm-update-package/example',
        'unknown:npm-update-package/example',
        'https://github.com',
        'https://github.com/npm-update-package'
      ]
      each(inputs, ({ title }, repository) => {
        void it(title, () => {
          const actual = parseGitRepository(repository)

          assert.strictEqual(actual, undefined)
        })
      })
    })
  })
})
