import { parseHTML } from '../../../html/parseHTML.js'
import { logger } from '../../../logger/logger.js'
import { parseMarkdown } from '../../../markdown/parseMarkdown.js'
import type { PullRequestMetadata } from './PullRequestMetadata.js'
import { isPullRequestMetadata } from './PullRequestMetadata.js'

export const extractPullRequestMetadata = (pullRequestBody: string, pullRequestNumber?: number): PullRequestMetadata | undefined => {
  const html = parseMarkdown(pullRequestBody)
  const document = parseHTML(html)
  const jsonElement = document.querySelector('#npm-update-package-metadata code')
  const json = jsonElement?.textContent ?? undefined

  if (json === undefined) {
    return undefined
  }

  let metadata: unknown
  try {
    metadata = JSON.parse(json)
  } catch {
    const pullRequest = pullRequestNumber === undefined ? 'Pull request metadata' : `Pull request #${pullRequestNumber} metadata`
    logger.warn(`${pullRequest} contains invalid JSON.`)
    return undefined
  }
  return isPullRequestMetadata(metadata) ? metadata : undefined
}
