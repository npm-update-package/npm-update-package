import { parseChangelog } from 'changelog-parser'
import { valid } from 'semver'

/**
 * Indexes parsed changelog entries by tag.
 * @param markdown - Contents of the repository's CHANGELOG.md.
 * @returns The first non-empty section for each recognized version.
 */
export const parseChangeLog = async (markdown: string): Promise<Map<string, string>> => {
  const { versions } = await parseChangelog({ text: markdown, removeMarkdown: false })
  const entries = new Map<string, string>()
  for (const { version, body } of versions) {
    const normalized = valid(version)
    if (normalized === null || body.trim() === '') continue
    const tag = `v${normalized}`
    if (!entries.has(tag)) entries.set(tag, body.trim())
  }
  return entries
}
