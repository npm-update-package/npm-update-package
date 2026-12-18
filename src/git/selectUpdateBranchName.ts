import { isBranchNameOccupied } from './isBranchNameOccupied.js'

/**
 * Selects a readable branch name or its hashed alternative.
 * @param occupied - The remote branches and branches created in the current run.
 * @param preferred - The readable branch name.
 * @param alternative - The branch name with a hash of the update.
 * @returns The available branch name, if either name is available.
 */
export const selectUpdateBranchName = (
  occupied: ReadonlySet<string>,
  preferred: string,
  alternative: string
): string | undefined => {
  if (!isBranchNameOccupied(occupied, preferred)) {
    return preferred
  }
  return isBranchNameOccupied(occupied, alternative) ? undefined : alternative
}
