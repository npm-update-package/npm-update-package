export const isPullRequestByNpmUpdatePackage = (pullRequest: { labels: Array<{ name: string }> }): boolean => {
  return pullRequest.labels.some(({ name }) => name === 'npm-update-package')
}
