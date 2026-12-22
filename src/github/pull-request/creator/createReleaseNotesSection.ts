import { parse } from 'semver'
import type { Release } from '../../releases/Release.js'
import { optimizeGitHubUrl } from './optimizeGitHubUrl.js'
import { formatChangeLogExcerpt } from './formatChangeLogExcerpt.js'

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
 * @param target - The version being installed.
 * @param level - Which versions keep their excerpts.
 * @param excerpts - Formatted entries shared across size reduction attempts.
 * @returns The Markdown section containing the release links.
 */
export const createReleaseNotesSection = (
  packageName: string,
  releases: readonly Release[],
  target: string,
  level: ReleaseNotesLevel,
  excerpts = new Map<string, string>()
): string => {
  if (level === 'summary') {
    const sources = new Set(releases.map(({ url, changes }) => {
      const source = optimizeGitHubUrl(url)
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
    const optimizedUrl = optimizeGitHubUrl(url).toString()
    const label = changes === undefined ? tag : `${tag} (CHANGELOG.md)`
    const link = `### [${label}](${optimizedUrl})`
    if (changes === undefined || changes === '' || !shouldIncludeExcerpt(tag, target, level)) return link

    const excerpt = excerpts.get(tag) ?? formatChangeLogExcerpt(changes, url)
    excerpts.set(tag, excerpt)
    return excerpt === '' ? link : `${link}\n\n${excerpt}`
  })
  return `## Release notes

<details>
<summary>${packageName}</summary>

${items.join('\n\n')}

</details>`
}
