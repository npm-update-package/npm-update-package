import assert from 'node:assert'
import {
  describe,
  it
} from 'node:test'
import { each } from 'test-each'
import type { OutdatedPackage } from '../../../core/OutdatedPackage.js'
import type { GitRepository } from '../../../git/GitRepository.js'
import { parseGitRepository } from '../../../git/parseGitRepository.js'
import { DependencyType } from '../../../package-json/DependencyType.js'
import { parseSemVer } from '../../../semver/parseSemVer.js'
import { SemVerLevel } from '../../../semver/SemVerLevel.js'
import { createPackageDiffsSection } from './createPackageDiffsSection.js'

await describe('createPackageDiffsSection', async () => {
  await describe('create', async () => {
    await describe('returns Package Diffs section', async () => {
      const outdatedPackage: OutdatedPackage = {
        name: '@npm-update-package/example',
        currentVersion: parseSemVer('1.0.0'),
        newVersion: parseSemVer('2.0.0'),
        level: SemVerLevel.Major,
        dependencyType: DependencyType.Dependencies
      }
      const inputs: Array<{
        gitRepo: GitRepository | undefined
        expected: string
      }> = [
        // Repository does not exist
        {
          gitRepo: undefined,
          expected: `## Package diffs

- [npmfs](https://npmfs.com/compare/@npm-update-package/example/1.0.0/2.0.0)
- [Package Diff](https://diff.intrinsic.com/@npm-update-package/example/1.0.0/2.0.0)
- [Renovate Bot Package Diff](https://renovatebot.com/diffs/npm/@npm-update-package/example/1.0.0/2.0.0)`
        },
        // Repository exists
        {
          gitRepo: parseGitRepository('https://github.com/npm-update-package/example'),
          expected: `## Package diffs

- [GitHub](https://github.test/npm-update-package/example/compare/v1.0.0...v2.0.0)
- [npmfs](https://npmfs.com/compare/@npm-update-package/example/1.0.0/2.0.0)
- [Package Diff](https://diff.intrinsic.com/@npm-update-package/example/1.0.0/2.0.0)
- [Renovate Bot Package Diff](https://renovatebot.com/diffs/npm/@npm-update-package/example/1.0.0/2.0.0)`
        }
      ]
      each(inputs, ({ title }, { gitRepo, expected }) => {
        void it(title, () => {
          const actual = createPackageDiffsSection({ outdatedPackage, gitRepo, githubHost: 'github.test' })

          assert.strictEqual(actual, expected)
        })
      })
    })
  })
})
