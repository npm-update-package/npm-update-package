import { URL } from 'node:url'

/**
 * Routes GitHub.com links in generated PR sections through the GitHub redirect service.
 * @param url - The link to optimize. A URL object is updated in place.
 * @returns The redirect URL for github.com or the original URL for other hosts.
 */
export const optimizeGitHubUrl = (url: string | URL): URL => {
  const optimizedUrl = url instanceof URL ? url : new URL(url)

  if (optimizedUrl.host === 'github.com') {
    optimizedUrl.host = 'redirect.github.com'
  }

  return optimizedUrl
}
