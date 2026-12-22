import type { PullRequestMetadata } from './PullRequestMetadata.js'
import { isPullRequestMetadata } from './PullRequestMetadata.js'

export const extractPullRequestMetadata = (pullRequestBody: string): PullRequestMetadata | undefined => {
  // Match the generated block independently of Markdown preceding it.
  const lines = pullRequestBody.replaceAll('\r\n', '\n').split('\n')
  const marker = '<div id="npm-update-package-metadata">'
  const start = lines.indexOf(marker)
  if (start === -1 || start !== lines.lastIndexOf(marker)) return undefined

  const fence = start + 2
  if (lines[start + 1] !== '' || lines[fence] !== '```json') return undefined

  const end = lines.indexOf('```', fence + 1)
  if (end === -1 || lines[end + 1] !== '' || lines[end + 2] !== '</div>') return undefined

  const json = lines.slice(fence + 1, end).join('\n')
  try {
    const metadata: unknown = JSON.parse(json)
    return isPullRequestMetadata(metadata) ? metadata : undefined
  } catch {
    return undefined
  }
}
