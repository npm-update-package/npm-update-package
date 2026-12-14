import type { Release } from '../../releases/Release.js'
import { optimizeGitHubUrl } from './optimizeGitHubUrl.js'

/**
 * Builds the PR section linking to the releases for a dependency update.
 * @param releases - The releases to include in order.
 * @param githubHost - The host to use for GitHub links.
 * @returns The Markdown section containing the release links.
 */
export const createReleaseNotesSection = (releases: readonly Release[], githubHost: string): string => {
  const items = releases.map(({
    tag,
    url
  }) => {
    const optimizedUrl = optimizeGitHubUrl(url, githubHost).toString()
    return `- [${tag}](${optimizedUrl})`
  })
  return `## Release notes

${items.join('\n')}`
}
