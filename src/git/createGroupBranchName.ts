import { createHash } from 'node:crypto'
import type { PackageUpdateGroup } from '../core/PackageUpdateGroup.js'

/**
 * Creates a readable branch name with an optional hash of the update targets.
 * @param group - The group whose updates will be committed.
 * @param shouldIncludeHash - Whether to append a hash to disambiguate a branch name.
 * @returns The branch name, independent of the order of the updates.
 */
export const createGroupBranchName = (group: PackageUpdateGroup, shouldIncludeHash = false): string => {
  const { name, packages } = group
  const slug = name.normalize('NFKC').toLowerCase().replaceAll(/[^\p{Letter}\p{Number}]+/gu, '-').replaceAll(/^-|-$/g, '')
  const prefix = [...slug].slice(0, 48).join('').replace(/-$/, '') || 'group'
  const branch = `npm-update-package/groups/${prefix}`
  if (!shouldIncludeHash) {
    return branch
  }
  const targets = packages.map(pkg => `${pkg.name}@${pkg.newVersion.version}`).toSorted((a, b) => a.localeCompare(b, 'en'))
  const hash = createHash('sha256').update(JSON.stringify([name, targets])).digest('hex')
  return `${branch}--${hash.slice(0, 24)}`
}
