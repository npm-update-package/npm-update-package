/**
 * Checks for an existing ref at the proposed name or a conflicting path.
 * @param occupied - The current branch names.
 * @param name - The proposed branch name.
 * @returns Whether Git would reject the new name because of an existing branch.
 */
export const isBranchNameOccupied = (occupied: ReadonlySet<string>, name: string): boolean => {
  for (const branch of occupied) {
    if (branch === name || branch.startsWith(`${name}/`) || name.startsWith(`${branch}/`)) {
      return true
    }
  }
  return false
}
