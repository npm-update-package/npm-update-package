import { createHash } from 'node:crypto'
import type { PackageUpdateGroup } from '../core/PackageUpdateGroup.js'

/**
 * Creates a stable branch name using a readable group name and a hash of its targets.
 * @param group - The group whose updates will be committed.
 * @returns The branch name, independent of the order of the updates.
 */
export const createGroupBranchName = (group: PackageUpdateGroup): string => {
  const { name, packages } = group
  const slug = name.normalize('NFKC').toLowerCase().replaceAll(/[^\p{Letter}\p{Number}]+/gu, '-').replaceAll(/^-|-$/g, '')
  const prefix = [...slug].slice(0, 48).join('').replace(/-$/, '') || 'group'
  const targets = packages.map(pkg => `${pkg.name}@${pkg.newVersion.version}`).toSorted((a, b) => a.localeCompare(b, 'en'))
  const hash = createHash('sha256').update(JSON.stringify([name, targets])).digest('hex')
  return `npm-update-package/groups/${prefix}/${hash.slice(0, 24)}`
}
