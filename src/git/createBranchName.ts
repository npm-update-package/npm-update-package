import { createHash } from 'node:crypto'
import type { OutdatedPackage } from '../core/OutdatedPackage.js'

/**
 * Builds a flat branch name for one package and its exact target version.
 * @param outdatedPackage - The package and its selected update.
 * @param shouldIncludeHash - Whether to append a hash to disambiguate a branch name.
 * @returns The branch name with the full target version.
 */
export const createBranchName = (outdatedPackage: OutdatedPackage, shouldIncludeHash = false): string => {
  const { name, newVersion } = outdatedPackage
  const packageName = name.replace(/^@/, '').replaceAll('/', '-')
  const branch = `npm-update-package/${packageName}-v${newVersion.version}`
  if (!shouldIncludeHash) {
    return branch
  }

  const hash = createHash('sha256').update(JSON.stringify([name, newVersion.version])).digest('hex')
  return `${branch}--${hash.slice(0, 24)}`
}
