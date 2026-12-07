import type { Terminal } from '../terminal/Terminal.js'

/** Runs Git commands against the current working directory. */
export class Git {
  /**
   * Creates a Git command wrapper.
   * @param terminal - The command runner used to invoke Git.
   */
  constructor (private readonly terminal: Terminal) {}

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
   * @param startCommit - The starting revision. Defaults to the current HEAD.
   */
  async createBranch (branchName: string, startCommit?: string): Promise<void> {
    await this.terminal.run('git', 'checkout', '-b', branchName, ...(startCommit === undefined ? [] : [startCommit]))
  }

  /**
   * Fetches a branch from origin, first fetching the full history if the repository is shallow.
   * @param branchName - The branch to fetch from origin.
   * @param shouldUnshallow - Whether to fetch the full history in a shallow checkout.
   * @returns The fetched branch's tip commit ID.
   */
  async fetchBranch (branchName: string, shouldUnshallow = true): Promise<string> {
    if (shouldUnshallow && await this.terminal.run('git', 'rev-parse', '--is-shallow-repository') === 'true') {
      await this.terminal.run('git', 'fetch', '--unshallow', 'origin')
    }
    await this.terminal.run('git', 'fetch', 'origin', `refs/heads/${branchName}`)
    return await this.getRevision('FETCH_HEAD')
  }

  /**
   * Resolves a Git revision to its object ID.
   * @param ref - The revision to resolve. Defaults to HEAD.
   * @returns The object ID returned by Git.
   */
  async getRevision (ref = 'HEAD'): Promise<string> {
    return await this.terminal.run('git', 'rev-parse', '--verify', ref)
  }

  /**
   * Resolves a branch on origin without changing the local checkout.
   * @param branchName - The branch to look up.
   * @returns The remote branch's tip commit ID.
   */
  async getRemoteBranchRevision (branchName: string): Promise<string> {
    const ref = `refs/heads/${branchName}`
    const output = await this.terminal.run('git', 'ls-remote', '--exit-code', '--refs', 'origin', ref)
    const [revision, foundRef] = output.split('\t', 2)
    if (revision === undefined || foundRef !== ref) {
      throw new Error(`Could not resolve origin/${branchName}.`)
    }
    return revision
  }

  /**
   * Reads a tracked file from a revision without checking it out.
   * @param revision - The revision containing the file.
   * @param file - The path relative to the repository root.
   * @returns The contents of the file.
   */
  async readFileAtRevision (revision: string, file: string): Promise<string> {
    return await this.terminal.run('git', 'show', `${revision}:${file}`)
  }

  /**
   * Reads the metadata for a commit.
   * @param sha - The commit ID.
   * @returns The parent commit IDs, author in `Name <email>` format, and trimmed commit message.
   */
  async getCommit (sha: string): Promise<{ parents: string[], author: string, message: string }> {
    const output = await this.terminal.run('git', 'show', '-s', '--format=%P%x00%an <%ae>%x00%B', sha)
    const [parents = '', author = '', message = ''] = output.split('\0', 3)
    return { parents: parents.split(' ').filter(Boolean), author, message: message.trim() }
  }

  /**
   * Reads the effective identity Git would use for the author of a new commit.
   * @returns The author in `Name <email>` format.
   */
  async getAuthor (): Promise<string> {
    const ident = await this.terminal.run('git', 'var', 'GIT_AUTHOR_IDENT')
    return ident.slice(0, ident.lastIndexOf('>') + 1)
  }

  /**
   * Checks whether one commit is an ancestor of another.
   * @param ancestor - The candidate ancestor's commit ID.
   * @param descendant - The candidate descendant's commit ID.
   * @returns Whether Git confirms the ancestry relationship.
   */
  async isAncestor (ancestor: string, descendant: string): Promise<boolean> {
    try {
      return await this.terminal.run('git', 'merge-base', ancestor, descendant) === ancestor
    } catch {
      return false
    }
  }

  /**
   * Lists paths changed between two revisions.
   * @param before - The revision to compare from.
   * @param after - The revision to compare to.
   * @returns The changed paths relative to the repository root.
   */
  async changedFiles (before: string, after: string): Promise<string[]> {
    const output = await this.terminal.run('git', 'diff', '--name-only', '-z', before, after, '--')
    return output.split('\0').filter(Boolean)
  }

  /**
   * Checks the index and working tree for changes to tracked files.
   * @returns Whether there are no staged or unstaged changes to tracked files.
   */
  async isClean (): Promise<boolean> {
    return await this.terminal.run('git', 'status', '--porcelain', '--untracked-files=no') === ''
  }

  /**
   * Merges a revision into the current branch with fast-forwarding and automatic commits disabled.
   * @param revision - The revision to merge.
   */
  async mergeWithoutCommit (revision: string): Promise<void> {
    await this.terminal.run('git', 'merge', '--no-commit', '--no-ff', revision)
  }

  /** Aborts a merge in progress, if there is one. */
  async abortMerge (): Promise<void> {
    try {
      await this.getRevision('MERGE_HEAD')
    } catch {
      return
    }
    await this.terminal.run('git', 'merge', '--abort')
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
   * Pushes a local branch to a specified branch on origin.
   * @param localBranch - The source branch in the local repository.
   * @param remoteBranch - The destination branch on origin.
   */
  async pushToBranch (localBranch: string, remoteBranch: string): Promise<void> {
    await this.terminal.run('git', 'push', 'origin', `refs/heads/${localBranch}:refs/heads/${remoteBranch}`)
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
   * Restores the specified tracked files in both the index and working tree from HEAD.
   * @param files - The paths to restore.
   */
  async restoreTrackedFiles (...files: string[]): Promise<void> {
    await this.terminal.run('git', 'restore', '--source=HEAD', '--staged', '--worktree', '--', ...files)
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
