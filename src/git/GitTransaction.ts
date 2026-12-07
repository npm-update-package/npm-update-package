import { logger } from '../logger/logger.js'
import type { Git } from './Git.js'

export class GitTransaction {
  private readonly git: Git
  private readonly branchName: string
  private readonly files: string[]
  private readonly startPoint: string | undefined

  constructor ({
    git,
    branchName,
    files,
    startPoint
  }: {
    git: Git
    branchName: string
    files: string[],
    startPoint?: string
  }) {
    this.git = git
    this.branchName = branchName
    this.files = files
    this.startPoint = startPoint
  }

  async run<T> (operation: (params: {
    git: Git
    branchName: string
    files: string[]
  }) => Promise<T>): Promise<T> {
    await this.git.createBranch(this.branchName, this.startPoint)
    logger.info(`${this.branchName} branch has created.`)

    try {
      return await operation({
        git: this.git,
        branchName: this.branchName,
        files: this.files
      })
    } finally {
      await this.rollback()
    }
  }

  private async rollback (): Promise<void> {
    if (this.startPoint === undefined) {
      await this.git.restore(...this.files)
    } else {
      await this.git.abortMerge()
      await this.git.restoreTrackedFiles(...this.files)
    }
    await this.git.switch('-')
    await this.git.removeBranch(this.branchName)
    logger.info(`${this.branchName} branch has removed.`)
  }
}
