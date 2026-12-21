import type { Release } from '../../releases/Release.js'
import { optimizeGitHubUrl } from './optimizeGitHubUrl.js'

/**
 * Builds the PR section linking to the releases for a dependency update.
 * @param packageName - Dependency shown in the collapsed summary.
 * @param releases - The releases to include in order.
 * @param githubHost - The host to use for GitHub links.
 * @param excerptBudget - Space available for embedded changelog text for this dependency.
 * @returns The Markdown section containing the release links.
 */
export const createReleaseNotesSection = (
  packageName: string,
  releases: readonly Release[],
  githubHost: string,
  excerptBudget: number
): string => {
  let remaining = excerptBudget
  const items = releases.map(({
    tag,
    url,
    changes
  }) => {
    const optimizedUrl = optimizeGitHubUrl(url, githubHost).toString()
    const label = changes === undefined ? tag : `${tag} (CHANGELOG.md)`
    const link = `### [${label}](${optimizedUrl})`
    if (changes === undefined || remaining <= 0) return link

    // A blockquote confines even a truncated code fence to this excerpt.
    // Escape upstream HTML so it cannot close the details or spoof PR metadata.
    const limit = Math.min(remaining, 2000)
    const text = changes.slice(0, limit)
      .replaceAll('\r\n', '\n')
      .replaceAll('\r', '\n')
      .replaceAll(/<(?=[a-zA-Z/!?])/g, '&lt;')
      .replaceAll(/(?<![\w.])@(?=[a-zA-Z0-9])/g, '@\u{200B}')
      .replaceAll('\n', '\n> ')
    const excerpt = text.length > limit || changes.length > limit
      ? `${text.slice(0, limit - 1).trimEnd()}…`
      : text
    remaining -= excerpt.length
    return `${link}\n\n> ${excerpt}`
  })
  return `## Release notes

<details>
<summary>${packageName}</summary>

${items.join('\n\n')}

</details>`
}
