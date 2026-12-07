import { setTimeout } from 'node:timers/promises'
import type { GitRepository } from '../../../git/GitRepository.js'
import type {
  GitHub,
  PullRequest
} from '../../GitHub.js'
import { isPullRequestByNpmUpdatePackage } from '../finder/isPullRequestByNpmUpdatePackage.js'
import type { PullRequestDetails } from '../PullRequestDetails.js'

const headRefreshAttempts = 5
const headRefreshDelay = 250

/**
 * Edits the title and body of an existing npm-update-package pull request.
 */
export class PullRequestEditor {
  constructor (private readonly dependencies: { github: GitHub, gitRepo: GitRepository }) {}

  /**
   * Checks that the open pull request still matches the expected base, branch, content, and head commit.
   * @remarks GitHub can briefly report the previous head after a successful push.
   * @param pullRequest - The pull request snapshot used to prepare the update.
   * @param headSha - The commit ID the pull request must currently point to.
   * @throws If the pull request has changed or no longer has the npm-update-package label.
   */
  async verifyCurrent (pullRequest: PullRequest, headSha: string): Promise<void> {
    const { github, gitRepo } = this.dependencies
    const target = { owner: gitRepo.owner, repo: gitRepo.name, pullNumber: pullRequest.number }
    for (let attempt = 0; attempt < headRefreshAttempts; attempt++) {
      if (attempt > 0) {
        await setTimeout(headRefreshDelay * 2 ** (attempt - 1))
      }
      const current = await github.fetchPullRequest(target)
      if (current.state !== 'open' || current.head.ref !== pullRequest.head.ref ||
        current.base.ref !== pullRequest.base.ref || !isPullRequestByNpmUpdatePackage(current) ||
        current.title !== pullRequest.title || current.body !== pullRequest.body) {
        break
      }
      if (current.head.sha === headSha) {
        return
      }
      if (current.head.sha !== pullRequest.head.sha) {
        break
      }
    }
    throw new Error(`Pull request #${pullRequest.number} changed before its title and body could be updated.`)
  }

  /**
   * Rechecks the pull request and replaces its title and body.
   * @param pullRequest - The pull request snapshot used to prepare the update.
   * @param headSha - The expected head commit ID after the branch push.
   * @param details - The replacement title and body.
   */
  async update (pullRequest: PullRequest, headSha: string, details: PullRequestDetails): Promise<void> {
    await this.verifyCurrent(pullRequest, headSha)
    const { github, gitRepo } = this.dependencies
    const target = { owner: gitRepo.owner, repo: gitRepo.name, pullNumber: pullRequest.number }
    await github.updatePullRequest({ ...target, ...details })
  }
}
