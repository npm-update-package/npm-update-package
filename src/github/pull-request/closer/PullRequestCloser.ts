import type {
  GitHub,
  PullRequest
} from '../../GitHub.js'

export class PullRequestCloser {
  private readonly github: GitHub

  constructor (github: GitHub) {
    this.github = github
  }

  async close (pullRequest: PullRequest): Promise<void> {
    const owner = pullRequest.base.repo.owner.login
    const repo = pullRequest.base.repo.name
    await this.github.closePullRequest({
      owner,
      repo,
      pullNumber: pullRequest.number
    })
    await this.github.deleteBranch({
      owner,
      repo,
      branch: pullRequest.head.ref
    })
  }
}
