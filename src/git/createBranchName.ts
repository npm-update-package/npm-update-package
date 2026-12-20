import { createHash } from 'node:crypto'

export const updateBranchPrefix = 'npm-update-package/'

export interface BranchTarget {
  name: string
  newVersion: { version: string }
}

/**
 * Builds a flat branch name for one package and its exact target version.
 * @param outdatedPackage - The package and its selected update.
 * @param shouldIncludeHash - Whether to append a hash to disambiguate a branch name.
 * @returns The branch name with the full target version.
 */
export const createBranchName = (outdatedPackage: BranchTarget, shouldIncludeHash = false): string => {
  const { name, newVersion } = outdatedPackage
  const packageName = name.replace(/^@/, '').replaceAll('/', '-')
  const branch = `${updateBranchPrefix}${packageName}-${newVersion.version}`
  if (!shouldIncludeHash) {
    return branch
  }

  const hash = createHash('sha256').update(JSON.stringify([name, newVersion.version])).digest('hex')
  return `${branch}--${hash.slice(0, 7)}`
}
