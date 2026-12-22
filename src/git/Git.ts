import type { Options } from '../options/Options.js'
import { runCommand } from '../terminal/runCommand.js'

/** Runs Git commands against the current working directory. */
export class Git {
  private readonly commitConfig: string[] = []

  constructor ({ gitUserName, gitUserEmail }: Pick<Options, 'gitUserName' | 'gitUserEmail'> = {}) {
    if (gitUserName !== undefined) {
      this.commitConfig.push('-c', `user.name=${gitUserName}`)
    }
    if (gitUserEmail !== undefined) {
      this.commitConfig.push('-c', `user.email=${gitUserEmail}`)
    }
  }

  /**
   * Stages the specified files in the index.
   * @param files - The paths to stage.
   */
  async add (...files: string[]): Promise<void> {
    await runCommand('git', 'add', ...files)
  }

  /**
   * Creates a commit from the staged changes.
   * @param message - The commit message.
   */
  async commit (message: string): Promise<void> {
    await runCommand('git', ...this.commitConfig, 'commit', '--message', message)
  }

  /**
   * Creates a local branch and checks it out.
   * @param branchName - The name of the new branch.
   */
  async createBranch (branchName: string): Promise<void> {
    await runCommand('git', 'checkout', '-b', branchName)
  }

  /**
   * Reads the push URL configured for origin.
   * @returns The remote push URL.
   */
  async getRemoteUrl (): Promise<string> {
    const output = await runCommand('git', 'remote', 'get-url', '--push', 'origin')
    return output.trim()
  }

  /**
   * Pushes a local branch to origin.
   * @param branchName - The local branch to push.
   */
  async push (branchName: string): Promise<void> {
    await runCommand('git', 'push', 'origin', branchName)
  }

  /**
   * Force-deletes a local branch.
   * @param branchName - The local branch to delete.
   */
  async removeBranch (branchName: string): Promise<void> {
    await runCommand('git', 'branch', '-D', branchName)
  }

  /**
   * Restores the specified working-tree files from the index.
   * @param files - The paths to restore.
   */
  async restore (...files: string[]): Promise<void> {
    await runCommand('git', 'checkout', ...files)
  }

  /**
   * Checks out an existing branch.
   * @param branchName - The branch to check out, or `-` to return to the previous checkout.
   */
  async switch (branchName: string): Promise<void> {
    await runCommand('git', 'checkout', branchName)
  }
}
