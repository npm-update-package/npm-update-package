import type { Branch } from '../../GitHub.js'

/**
 * Looks up a remote branch by its exact name.
 * @param branches - The branches already fetched from GitHub.
 * @param branchName - The branch name to look up.
 * @returns The matching branch, or `undefined` if it is absent.
 */
export const findBranchByName = (branches: readonly Branch[], branchName: string): Branch | undefined => {
  return branches.find(({ name }) => name === branchName)
}
