import type { Release } from '../../releases/Release.js'
import { optimizeGitHubUrl } from './optimizeGitHubUrl.js'

/**
 * Builds the PR section linking to the releases for a dependency update.
 * @param releases - The releases to include in order.
 * @param githubHost - The host to use for GitHub links.
 * @param excerptBudget - Space available for embedded changelog text for this dependency.
 * @returns The Markdown section containing the release links.
 */
export const createReleaseNotesSection = (releases: readonly Release[], githubHost: string, excerptBudget: number): string => {
  let remaining = excerptBudget
  const items = releases.map(({
    tag,
    url,
    changes
  }) => {
    const optimizedUrl = optimizeGitHubUrl(url, githubHost).toString()
    if (changes === undefined) return `- [${tag}](${optimizedUrl})`
    // Indent as a code block inside the list so upstream text cannot inject PR markup.
    const link = `- [${tag} (CHANGELOG.md)](${optimizedUrl})`
    if (remaining <= 0) return link
    const limit = Math.min(remaining, 2000)
    const text = changes.slice(0, limit).replaceAll('\n', '\n      ')
    const excerpt = text.length > limit || changes.length > limit
      ? `${text.slice(0, limit - 1).trimEnd()}…`
      : text
    remaining -= Math.min(limit, text.length)
    return `${link}\n\n      ${excerpt}\n`
  })
  return `## Release notes

${items.join('\n')}`
}
