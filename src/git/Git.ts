import type { Terminal } from '../terminal/Terminal.js'

/** Runs Git commands against the current working directory. */
export class Git {
  private readonly terminal: Terminal

  /**
   * Creates a Git command wrapper.
   * @param terminal - The command runner used to invoke Git.
   */
  constructor (terminal: Terminal) {
    this.terminal = terminal
  }

  /**
   * Stages the specified files in the index.
   * @param files - The paths to stage.
   */
  async add (...files: string[]): Promise<void> {
    await this.terminal.run('git', 'add', ...files)
  }

  /**
   * Creates a commit from the staged changes.
   * @param message - The commit message.
   */
  async commit (message: string): Promise<void> {
    await this.terminal.run('git', 'commit', '--message', message)
  }

  /**
   * Creates a local branch and checks it out.
   * @param branchName - The name of the new branch.
   */
  async createBranch (branchName: string): Promise<void> {
    await this.terminal.run('git', 'checkout', '-b', branchName)
  }

  /**
   * Reads the push URL configured for origin.
   * @returns The remote push URL.
   */
  async getRemoteUrl (): Promise<string> {
    const output = await this.terminal.run('git', 'remote', 'get-url', '--push', 'origin')
    return output.trim()
  }

  /**
   * Pushes a local branch to origin.
   * @param branchName - The local branch to push.
   */
  async push (branchName: string): Promise<void> {
    await this.terminal.run('git', 'push', 'origin', branchName)
  }

  /**
   * Force-deletes a local branch.
   * @param branchName - The local branch to delete.
   */
  async removeBranch (branchName: string): Promise<void> {
    await this.terminal.run('git', 'branch', '-D', branchName)
  }

  /**
   * Restores the specified working-tree files from the index.
   * @param files - The paths to restore.
   */
  async restore (...files: string[]): Promise<void> {
    await this.terminal.run('git', 'checkout', ...files)
  }

  /**
   * Sets a value in the repository's Git configuration.
   * @param key - The configuration key.
   * @param value - The value to assign.
   */
  async setConfig (key: string, value: string): Promise<void> {
    await this.terminal.run('git', 'config', key, value)
  }

  /**
   * Checks out an existing branch.
   * @param branchName - The branch to check out, or `-` to return to the previous checkout.
   */
  async switch (branchName: string): Promise<void> {
    await this.terminal.run('git', 'checkout', branchName)
  }
}
