import type { Branch } from '../../GitHub.js'

export class BranchFinder {
  private readonly branches: Branch[]

  constructor (branches: Branch[]) {
    this.branches = branches
  }

  findByName (branchName: string): Branch | undefined {
    return this.branches.find(({ name }) => name === branchName)
  }
}
