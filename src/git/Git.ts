import type { Terminal } from '../terminal/Terminal.js'

export class Git {
  constructor (private readonly terminal: Terminal) {}

  async add (...files: string[]): Promise<void> {
    await this.terminal.run('git', 'add', ...files)
  }

  async commit (message: string): Promise<void> {
    await this.terminal.run('git', 'commit', '--message', message)
  }

  async createBranch (branchName: string, startCommit?: string): Promise<void> {
    await this.terminal.run('git', 'checkout', '-b', branchName, ...(startCommit === undefined ? [] : [startCommit]))
  }

  async fetchBranch (branchName: string): Promise<string> {
    if (await this.terminal.run('git', 'rev-parse', '--is-shallow-repository') === 'true') {
      await this.terminal.run('git', 'fetch', '--unshallow', 'origin')
    }
    await this.terminal.run('git', 'fetch', 'origin', `refs/heads/${branchName}`)
    return await this.getRevision('FETCH_HEAD')
  }

  async getRevision (ref = 'HEAD'): Promise<string> {
    return await this.terminal.run('git', 'rev-parse', '--verify', ref)
  }

  async getCommit (sha: string): Promise<{ parents: string[], author: string, message: string }> {
    const output = await this.terminal.run('git', 'show', '-s', '--format=%P%x00%an <%ae>%x00%B', sha)
    const [parents = '', author = '', message = ''] = output.split('\0', 3)
    return { parents: parents.split(' ').filter(Boolean), author, message: message.trim() }
  }

  async getAuthor (): Promise<string> {
    const ident = await this.terminal.run('git', 'var', 'GIT_AUTHOR_IDENT')
    return ident.slice(0, ident.lastIndexOf('>') + 1)
  }

  async isAncestor (ancestor: string, descendant: string): Promise<boolean> {
    try {
      return await this.terminal.run('git', 'merge-base', ancestor, descendant) === ancestor
    } catch {
      return false
    }
  }

  async changedFiles (before: string, after: string): Promise<string[]> {
    const output = await this.terminal.run('git', 'diff', '--name-only', '-z', before, after, '--')
    return output.split('\0').filter(Boolean)
  }

  async isClean (): Promise<boolean> {
    return await this.terminal.run('git', 'status', '--porcelain', '--untracked-files=no') === ''
  }

  async mergeWithoutCommit (revision: string): Promise<void> {
    await this.terminal.run('git', 'merge', '--no-commit', '--no-ff', revision)
  }

  async abortMerge (): Promise<void> {
    try {
      await this.getRevision('MERGE_HEAD')
    } catch {
      return
    }
    await this.terminal.run('git', 'merge', '--abort')
  }

  async getRemoteUrl (): Promise<string> {
    const output = await this.terminal.run('git', 'remote', 'get-url', '--push', 'origin')
    return output.trim()
  }

  async push (branchName: string): Promise<void> {
    await this.terminal.run('git', 'push', 'origin', branchName)
  }

  async pushToBranch (localBranch: string, remoteBranch: string): Promise<void> {
    await this.terminal.run('git', 'push', 'origin', `refs/heads/${localBranch}:refs/heads/${remoteBranch}`)
  }

  async removeBranch (branchName: string): Promise<void> {
    await this.terminal.run('git', 'branch', '-D', branchName)
  }

  async restore (...files: string[]): Promise<void> {
    await this.terminal.run('git', 'checkout', ...files)
  }

  async restoreTrackedFiles (...files: string[]): Promise<void> {
    await this.terminal.run('git', 'restore', '--source=HEAD', '--staged', '--worktree', '--', ...files)
  }

  async setConfig (key: string, value: string): Promise<void> {
    await this.terminal.run('git', 'config', key, value)
  }

  async switch (branchName: string): Promise<void> {
    await this.terminal.run('git', 'checkout', branchName)
  }
}
