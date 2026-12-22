import { parse } from 'semver'
import type { Release } from '../../releases/Release.js'
import { optimizeGitHubUrl } from './optimizeGitHubUrl.js'

export type ReleaseNotesLevel = 'all' | 'minor' | 'major' | 'target' | 'links' | 'summary'

const shouldIncludeExcerpt = (tag: string, target: string, level: ReleaseNotesLevel): boolean => {
  if (level === 'all') return true
  if (level === 'links') return false
  const version = parse(tag)
  if (!version) return false
  if (version.version === target) return true
  if (level === 'target' || version.prerelease.length > 0 || version.patch !== 0) return false
  return level === 'minor' || version.minor === 0 || version.major === 0
}

/**
 * Builds the PR section linking to the releases for a dependency update.
 * @param packageName - Dependency shown in the collapsed summary.
 * @param releases - The releases to include in order.
 * @param githubHost - The host to use for GitHub links.
 * @param target - The version being installed.
 * @param level - Which versions keep their excerpts.
 * @returns The Markdown section containing the release links.
 */
export const createReleaseNotesSection = (
  packageName: string,
  releases: readonly Release[],
  githubHost: string,
  target: string,
  level: ReleaseNotesLevel
): string => {
  if (level === 'summary') {
    const sources = new Set(releases.map(({ url, changes }) => {
      const source = optimizeGitHubUrl(url, githubHost)
      if (changes !== undefined) return `[CHANGELOG.md](${source.toString()})`
      source.pathname = source.pathname.replace(/\/tag\/[^/]+$/, '')
      return `[GitHub Releases](${source.toString()})`
    }))
    return `## Release notes\n\n${[...sources].join(' · ')}`
  }
  const items = releases.map(({
    tag,
    url,
    changes
  }) => {
    const optimizedUrl = optimizeGitHubUrl(url, githubHost).toString()
    const label = changes === undefined ? tag : `${tag} (CHANGELOG.md)`
    const link = `### [${label}](${optimizedUrl})`
    if (changes === undefined || !shouldIncludeExcerpt(tag, target, level)) return link

    // A blockquote confines even a truncated code fence to this excerpt.
    // Escape upstream HTML so it cannot close the details or spoof PR metadata.
    const limit = 2000
    const text = changes.slice(0, limit)
      .replaceAll('\r\n', '\n')
      .replaceAll('\r', '\n')
      .replaceAll(/<(?=[a-zA-Z/!?])/g, '&lt;')
      .replaceAll(/(?<![\w.])@(?=[a-zA-Z0-9])/g, '@\u{200B}')
      .replaceAll('\n', '\n> ')
    const excerpt = text.length > limit || changes.length > limit
      ? `${text.slice(0, limit - 1).trimEnd()}…`
      : text
    return `${link}\n\n> ${excerpt}`
  })
  return `## Release notes

<details>
<summary>${packageName}</summary>

${items.join('\n\n')}

</details>`
}
