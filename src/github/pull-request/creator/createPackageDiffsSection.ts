import type { OutdatedPackage } from '../../../core/OutdatedPackage.js'
import type { GitRepository } from '../../../git/GitRepository.js'
import { optimizeGitHubUrl } from './optimizeGitHubUrl.js'

interface PackageDiffsSectionParams {
  outdatedPackage: OutdatedPackage
  gitRepo?: GitRepository | undefined
  githubHost: string
}

/**
 * Builds the PR section linking to diffs for a dependency update.
 * @param params - The dependency update, optional repository, and GitHub link host.
 * @returns The Markdown section containing the diff links.
 */
export const createPackageDiffsSection = (params: PackageDiffsSectionParams): string => {
  const { outdatedPackage, gitRepo, githubHost } = params
  const packageName = outdatedPackage.name
  const currentVersion = outdatedPackage.currentVersion.version
  const newVersion = outdatedPackage.newVersion.version
  const links: string[] = []

  if (gitRepo?.isGitHub === true) {
    const url = `${gitRepo.url.toString()}/compare/v${currentVersion}...v${newVersion}`
    const optimizedUrl = optimizeGitHubUrl(url, githubHost).toString()
    links.push(`- [GitHub](${optimizedUrl})`)
  }

  links.push(
    `- [npmfs](https://npmfs.com/compare/${packageName}/${currentVersion}/${newVersion})`,
    `- [Package Diff](https://diff.intrinsic.com/${packageName}/${currentVersion}/${newVersion})`,
    `- [Renovate Bot Package Diff](https://renovatebot.com/diffs/npm/${packageName}/${currentVersion}/${newVersion})`
  )
  return `## Package diffs

${links.join('\n')}`
}
