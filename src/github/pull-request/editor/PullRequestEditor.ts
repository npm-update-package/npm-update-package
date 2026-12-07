import type { GitRepository } from '../../../git/GitRepository.js'
import type {
  GitHub,
  PullRequest
} from '../../GitHub.js'
import { isPullRequestByNpmUpdatePackage } from '../finder/isPullRequestByNpmUpdatePackage.js'

export class PullRequestEditor {
  constructor (private readonly dependencies: { github: GitHub, gitRepo: GitRepository }) {}

  async verifyCurrent (pullRequest: PullRequest, headSha: string): Promise<void> {
    const { github, gitRepo } = this.dependencies
    const target = { owner: gitRepo.owner, repo: gitRepo.name, pullNumber: pullRequest.number }
    const current = await github.fetchPullRequest(target)
    if (current.state !== 'open' || current.head.sha !== headSha || current.head.ref !== pullRequest.head.ref ||
      current.base.ref !== pullRequest.base.ref || !isPullRequestByNpmUpdatePackage(current) ||
      current.title !== pullRequest.title || current.body !== pullRequest.body) {
      throw new Error(`Pull request #${pullRequest.number} changed before its title and body could be updated.`)
    }
  }

  async update (pullRequest: PullRequest, headSha: string, details: { title: string, body: string }): Promise<void> {
    await this.verifyCurrent(pullRequest, headSha)
    const { github, gitRepo } = this.dependencies
    const target = { owner: gitRepo.owner, repo: gitRepo.name, pullNumber: pullRequest.number }
    await github.updatePullRequest({ ...target, ...details })
  }
}
