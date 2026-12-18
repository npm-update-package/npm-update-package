import { createHash } from 'node:crypto'
import type { PackageUpdateGroup } from '../core/PackageUpdateGroup.js'

/**
 * Creates a stable branch name for the group and its selected versions.
 * @param group - The group whose updates will be committed.
 * @returns The branch name, independent of the order of the updates.
 */
export const createGroupBranchName = (group: PackageUpdateGroup): string => {
  const { name, packages } = group
  const targets = packages.map(pkg => `${pkg.name}@${pkg.newVersion.version}`).toSorted((a, b) => a.localeCompare(b, 'en'))
  const hash = createHash('sha256').update(JSON.stringify([name, targets])).digest('hex')
  return `npm-update-package/groups/${hash.slice(0, 24)}`
}
