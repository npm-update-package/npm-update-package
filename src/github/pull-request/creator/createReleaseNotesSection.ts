import type { Release } from '../../releases/Release.js'
import { optimizeGitHubUrl } from './optimizeGitHubUrl.js'

/**
 * Builds the list of GitHub release links for a dependency update.
 * @param releases - The published releases in version order.
 * @returns The Markdown section containing the release links.
 */
export const createReleaseNotesSection = (releases: readonly Release[]): string => {
  const items = releases.map(({ tag, url }) => `- [${tag}](${optimizeGitHubUrl(url).toString()})`)
  return `## Release notes\n\n${items.join('\n')}`
}
