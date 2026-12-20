import { lexer } from 'marked'
import { valid } from 'semver'

/**
 * Indexes Markdown release sections by tag, keeping subheadings and fenced examples intact.
 * @param markdown - Contents of the repository's CHANGELOG.md.
 * @returns The first non-empty section for each recognized version.
 */
export const parseChangeLog = (markdown: string): Map<string, string> => {
  const entries = new Map<string, string>()
  let current: { tag: string, depth: number, text: string } | undefined
  const finish = (): void => {
    if (current !== undefined && !entries.has(current.tag) && current.text.trim() !== '') {
      entries.set(current.tag, current.text.trim())
    }
    current = undefined
  }

  for (const token of lexer(markdown)) {
    // A raw HTML block may swallow later Markdown headings until the next blank line.
    if (token.type === 'html') {
      finish()
      continue
    }
    if (token.type === 'heading') {
      // Accept bare versions and Markdown links such as [1.2.3](url) or [v1.2.3].
      const heading = token.text.replace(/^\[([^\]]+)\](?:\([^)]*\))?/, '$1')
      const [label] = heading.split(/\s+/, 1)
      const version = valid(label)
      if (version !== null || /^unreleased$/i.test(label ?? '') || token.depth <= (current?.depth ?? 0)) {
        finish()
        if (version !== null) {
          current = { tag: `v${version}`, depth: token.depth, text: '' }
        }
        continue
      }
    }
    if (current !== undefined) current.text += token.raw
  }
  finish()
  return entries
}
