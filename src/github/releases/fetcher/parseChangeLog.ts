import { parseChangelog } from 'changelog-parser'
import { remark } from 'remark'
import gfm from 'remark-gfm'
import inlineLinks from 'remark-inline-links'
import { valid } from 'semver'

// Resolve document-wide definitions before changelog-parser drops them.
// Preserve the original headings so bracketed versions remain recognizable.
const resolveReferences = (markdown: string): string => {
  if (!/^ {0,3}\[.+\]:/m.test(markdown)) return markdown
  const processor = remark().use(gfm).use(inlineLinks)
  const tree = processor.parse(markdown)
  processor.runSync(tree)
  return tree.children.map(node => node.type === 'heading'
    ? markdown.slice(node.position?.start.offset, node.position?.end.offset)
    : processor.stringify({ type: 'root', children: [node] }).trimEnd()
  ).join('\n\n')
}

/**
 * Indexes parsed changelog entries by tag.
 * @param markdown - Contents of the repository's CHANGELOG.md.
 * @returns The first non-empty section per version, or empty values for link-only entries.
 */
export const parseChangeLog = async (markdown: string): Promise<Map<string, string>> => {
  let resolved: string | undefined
  try {
    resolved = resolveReferences(markdown)
  } catch {
    // Still index the versions so a formatting failure never triggers extra release lookups.
  }
  const { versions } = await parseChangelog({ text: resolved ?? markdown, removeMarkdown: false })
  const entries = new Map<string, string>()
  for (const { version, body } of versions) {
    const normalized = valid(version)
    if (normalized === null || body.trim() === '') continue
    const tag = `v${normalized}`
    if (!entries.has(tag)) entries.set(tag, resolved === undefined ? '' : body.trim())
  }
  return entries
}
