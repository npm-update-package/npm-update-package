import type { OutdatedPackage } from '../../../core/OutdatedPackage.js'
import type { PackageUpdateGroup } from '../../../core/PackageUpdateGroup.js'
import { toJSON } from '../../../json/toJSON.js'
import { createPullRequestMetadata } from '../metadata/createPullRequestMetadata.js'

/**
 * Encodes the updates used to identify existing pull requests.
 * @param first - The first dependency update or the named group.
 * @param rest - The other updates included in the pull request.
 * @returns The Markdown metadata section.
 */
export const createMetadataSection = (first: OutdatedPackage | PackageUpdateGroup, ...rest: OutdatedPackage[]): string => {
  const metadata = 'packages' in first
    ? createPullRequestMetadata(first.packages, first.name)
    : createPullRequestMetadata([first, ...rest])
  const json = toJSON(metadata, {
    pretty: true
  })
  return `> [!IMPORTANT]
> Do not edit or remove the metadata below. \`npm-update-package\` uses it to identify this pull request.

<details>
<summary>Metadata</summary>

<div id="npm-update-package-metadata">

\`\`\`json
${json}
\`\`\`

</div>
</details>`
}
