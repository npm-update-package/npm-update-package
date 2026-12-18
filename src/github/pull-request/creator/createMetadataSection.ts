import type { OutdatedPackage } from '../../../core/OutdatedPackage.js'
import { toJSON } from '../../../json/toJSON.js'
import { createPullRequestMetadata } from '../metadata/createPullRequestMetadata.js'

/**
 * Encodes the updates used to identify existing pull requests.
 * @param first - The first dependency update.
 * @param rest - The other updates included in the pull request.
 * @returns The Markdown metadata section.
 */
export const createMetadataSection = (first: OutdatedPackage, ...rest: OutdatedPackage[]): string => {
  const metadata = createPullRequestMetadata([first, ...rest])
  const json = toJSON(metadata, {
    pretty: true
  })
  return `<details>
<summary>Metadata</summary>

**Don't remove or edit this section because it will be used by npm-update-package.**

<div id="npm-update-package-metadata">

\`\`\`json
${json}
\`\`\`

</div>
</details>`
}
