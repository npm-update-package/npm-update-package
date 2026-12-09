import type { OutdatedPackage } from '../../../core/OutdatedPackage.js'
import type { GitRepository } from '../../../git/GitRepository.js'
import type { GitHubUrlOptimizer } from './GitHubUrlOptimizer.js'

export class PackageDiffsSectionCreator {
  private readonly gitHubUrlOptimizer: GitHubUrlOptimizer

  constructor (gitHubUrlOptimizer: GitHubUrlOptimizer) {
    this.gitHubUrlOptimizer = gitHubUrlOptimizer
  }

  create ({
    outdatedPackage,
    gitRepo
  }: {
    outdatedPackage: OutdatedPackage
    gitRepo?: GitRepository | undefined
  }): string {
    const packageName = outdatedPackage.name
    const currentVersion = outdatedPackage.currentVersion.version
    const newVersion = outdatedPackage.newVersion.version
    const links: string[] = []

    if (gitRepo?.isGitHub === true) {
      const url = `${gitRepo.url.toString()}/compare/v${currentVersion}...v${newVersion}`
      const optimizedUrl = this.gitHubUrlOptimizer.optimize(url).toString()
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
}
