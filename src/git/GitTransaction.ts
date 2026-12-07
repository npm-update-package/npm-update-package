import { logger } from '../logger/logger.js'
import type { Git } from './Git.js'

/**
 * Runs an operation on a temporary branch and restores the original checkout afterward.
 */
export class GitTransaction {
  private readonly git: Git
  private readonly branchName: string
  private readonly files: string[]
  private readonly startCommit: string | undefined

  constructor ({
    git,
    branchName,
    files,
    startCommit
  }: {
    git: Git
    branchName: string
    files: string[],
    // Omit to branch from the current checkout using the original cleanup behavior.
    startCommit?: string
  }) {
    this.git = git
    this.branchName = branchName
    this.files = files
    this.startCommit = startCommit
  }

  /**
   * Runs an operation on the temporary branch and attempts cleanup even if the operation fails.
   * @param operation - The work to run with the temporary branch checked out.
   * @returns The result of the operation.
   */
  async run<T> (operation: (params: {
    git: Git
    branchName: string
    files: string[]
  }) => Promise<T>): Promise<T> {
    await this.git.createBranch(this.branchName, this.startCommit)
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
    if (this.startCommit === undefined) {
      await this.git.restore(...this.files)
    } else {
      // Explicit-start operations can merge and stage changes on the temporary branch.
      await this.git.abortMerge()
      await this.git.restoreTrackedFiles(...this.files)
    }
    await this.git.switch('-')
    await this.git.removeBranch(this.branchName)
    logger.info(`${this.branchName} branch has removed.`)
  }
}
