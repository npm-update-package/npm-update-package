import { URL } from 'node:url'

/**
 * Rewrites links on github.com to the configured host.
 * @param url - The link to optimize. A URL object is updated in place.
 * @param githubHost - The host to use for GitHub links.
 * @returns The URL with the configured host if applicable.
 */
export const optimizeGitHubUrl = (url: string | URL, githubHost: string): URL => {
  const optimizedUrl = url instanceof URL ? url : new URL(url)

  if (optimizedUrl.host === 'github.com') {
    optimizedUrl.host = githubHost
  }

  return optimizedUrl
}
