import { URL } from 'node:url'
import type { Root } from 'mdast'
import { remark } from 'remark'
import gfm from 'remark-gfm'
import github, { defaultBuildUrl } from 'remark-github'
import inlineLinks from 'remark-inline-links'
import { visit } from 'unist-util-visit'
import { optimizeGitHubUrl } from './optimizeGitHubUrl.js'

const limit = 2000

const resolveLink = (value: string, repository: string, isImage: boolean): string => {
  if (value.startsWith('//') || URL.canParse(value)) {
    const url = new URL(value, 'https://github.com')
    if (!['https:', 'http:', 'mailto:'].includes(url.protocol)) {
      throw new Error('Unsupported changelog link protocol.')
    }
    return optimizeGitHubUrl(url).toString()
  }

  // Resolve paths inside the repository, even for /docs or ../docs at its root.
  const path = new URL(value, 'https://github.com/CHANGELOG.md')
  const base = isImage
    ? `https://raw.githubusercontent.com/${repository}/HEAD`
    : `https://github.com/${repository}/blob/HEAD`
  return optimizeGitHubUrl(`${base}${path.pathname}${path.search}${path.hash}`).toString()
}

const preventMentions = (text: string): string =>
  text.replaceAll(/(?<![\w.])@(?=[a-zA-Z0-9])/g, '@\u{200B}')

const rewriteReferences = (tree: Root, repository: string): void => {
  visit(tree, node => {
    switch (node.type) {
      case 'link':
      case 'image':
        node.url = resolveLink(node.url, repository, node.type === 'image')
        break
      case 'html':
        // HTML blocks can also contain unparsed issue references.
        node.value = preventMentions(node.value).replaceAll('<', '&lt;')
          .replaceAll(/(#|\bGH-)(?=\d)/gi, '$1\u{200B}')
        break
      case 'text':
        node.value = preventMentions(node.value)
        break
    }
  })
}

// Linkification can expand a short entry past the excerpt limit. Use offsets
// from the rendered Markdown so the cutoff never bisects a generated link.
const shorten = (text: string): string => {
  let end = limit - 1
  const tree = remark().use(gfm).parse(text)
  visit(tree, ['link', 'image', 'inlineCode'], ({ position }) => {
    const start = position?.start.offset
    const stop = position?.end.offset
    if (start !== undefined && stop !== undefined && start < end && stop > end) {
      end = start
    }
  })
  return `${text.slice(0, end).trimEnd()}…`
}

/**
 * Formats a changelog entry for a different repository without editing code examples.
 * @param changes - Markdown from one release.
 * @param source - The original GitHub CHANGELOG.md URL.
 * @returns A quoted excerpt, or an empty string to keep only the source link.
 */
export const formatChangeLogExcerpt = (changes: string, source: string): string => {
  try {
    const repository = new URL(source).pathname.split('/').slice(1, 3).join('/')
    const processor = remark().use(gfm).use(inlineLinks).use(github, {
      repository,
      buildUrl: value => value.type === 'mention' ? false : defaultBuildUrl(value)
    })
    const tree = processor.parse(changes.slice(0, limit))
    processor.runSync(tree)
    rewriteReferences(tree, repository)
    const text = processor.stringify(tree).trimEnd().replaceAll('\n', '\n> ')
    const excerpt = text.length > limit || changes.length > limit
      ? shorten(text)
      : text
    return `> ${excerpt}`
  } catch {
    return ''
  }
}
