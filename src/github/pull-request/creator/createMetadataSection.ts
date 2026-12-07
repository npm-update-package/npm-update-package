import type { OutdatedPackage } from '../../../core/OutdatedPackage.js'
import { toJSON } from '../../../json/toJSON.js'
import { createPullRequestMetadata } from '../metadata/createPullRequestMetadata.js'

/**
 * Renders the machine-readable metadata as a collapsible section of the pull request body.
 * @param outdatedPackage - The dependency update described by the pull request.
 * @param headSha - The most recent managed commit ID, when tracked by the strategy.
 * @returns The Markdown and HTML for the metadata section.
 */
export const createMetadataSection = (outdatedPackage: OutdatedPackage, headSha?: string): string => {
  const metadata = createPullRequestMetadata([outdatedPackage], headSha)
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
