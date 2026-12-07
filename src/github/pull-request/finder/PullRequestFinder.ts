import type { OutdatedPackage } from '../../../core/OutdatedPackage.js'
import type { PullRequest } from '../../GitHub.js'
import { extractPullRequestMetadata } from '../metadata/extractPullRequestMetadata.js'
import { isPullRequestByNpmUpdatePackage } from './isPullRequestByNpmUpdatePackage.js'

export class PullRequestFinder {
  constructor (private readonly pullRequests: PullRequest[]) {}

  findOpenByBranchPrefix (baseBranch: string, prefix: string): PullRequest[] {
    return this.pullRequests.filter(pullRequest =>
      pullRequest.state === 'open' && pullRequest.base.ref === baseBranch &&
      pullRequest.head.repo?.id === pullRequest.base.repo.id && pullRequest.head.ref.startsWith(prefix)
    )
  }

  hasUpdateForVersion (baseBranch: string, { name, newVersion }: OutdatedPackage): boolean {
    return this.findOpenByBranchPrefix(baseBranch, `npm-update-package/${name}/`).some(pullRequest => {
      if (!isPullRequestByNpmUpdatePackage(pullRequest) || pullRequest.body === null) {
        return false
      }
      const metadata = extractPullRequestMetadata(pullRequest.body, pullRequest.number)
      return metadata?.headSha !== undefined && metadata.packages.some(pkg =>
        pkg.name === name && pkg.newVersion === newVersion.version
      )
    })
  }

  findByPackageName (packageName: string): PullRequest[] {
    return this.pullRequests
      .filter(pullRequest => isPullRequestByNpmUpdatePackage(pullRequest))
      .filter(({ body, number }) => {
        if (body === null) {
          return false
        }

        const metadata = extractPullRequestMetadata(body, number)

        if (metadata === undefined) {
          return false
        }

        const { packages } = metadata
        return packages.some(({ name }) => name === packageName)
      })
  }
}
