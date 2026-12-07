import type { PullRequest } from '../../GitHub.js'

// The GitHub list and get endpoints agree on label names but differ on description nullability.
type LabelName = Pick<PullRequest['labels'][number], 'name'>

export const isPullRequestByNpmUpdatePackage = (pullRequest: { labels: readonly LabelName[] }): boolean => {
  return pullRequest.labels.some(({ name }) => name === 'npm-update-package')
}
