import assert from 'node:assert'
import {
  describe,
  it
} from 'node:test'
import type { OutdatedPackage } from '../../../core/OutdatedPackage.js'
import { DependencyType } from '../../../package-json/DependencyType.js'
import { parseSemVer } from '../../../semver/parseSemVer.js'
import { SemVerLevel } from '../../../semver/SemVerLevel.js'
import { createRequirePackageJSON } from '../../../util/createRequirePackageJSON.js'
import { createMetadataSection } from './createMetadataSection.js'

const pkg = createRequirePackageJSON(import.meta.url)('../../../../package.json')

await describe('createMetadataSection', async () => {
  await it('returns metadata section', () => {
    const outdatedPackage: OutdatedPackage = {
      name: '@npm-update-package/example',
      currentVersion: parseSemVer('1.0.0'),
      newVersion: parseSemVer('2.0.0'),
      level: SemVerLevel.Major,
      dependencyType: DependencyType.Dependencies
    }

    const actual = createMetadataSection(outdatedPackage)

    assert.strictEqual(actual, `> [!IMPORTANT]
> Don't remove or edit this section because it will be used by npm-update-package.

<details>
<summary>Metadata</summary>

<div id="npm-update-package-metadata">

\`\`\`json
{
  "version": "${pkg.version}",
  "packages": [
    {
      "name": "@npm-update-package/example",
      "currentVersion": "1.0.0",
      "newVersion": "2.0.0",
      "level": "major"
    }
  ]
}
\`\`\`

</div>
</details>`)
  })
})
