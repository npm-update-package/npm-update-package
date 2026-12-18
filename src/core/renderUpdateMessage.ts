import type { OutdatedPackage } from './OutdatedPackage.js'
import type { PackageUpdateGroup } from './PackageUpdateGroup.js'

/**
 * Formats the commit message and pull request title for the selected updates.
 * @param update - A dependency or a named group of updates.
 * @returns A message with a target version only when it applies to every update.
 */
export const renderUpdateMessage = (update: OutdatedPackage | PackageUpdateGroup): string => {
  if ('packages' in update && update.packages.length > 1) {
    const groupName = update.name.trim().replaceAll(/\s+/g, ' ')
    const target = update.packages[0].newVersion.version
    const sameVersion = update.packages.every(pkg => pkg.newVersion.version === target)
    const message = `chore(deps): update ${groupName}`
    return sameVersion ? `${message} to v${target}` : message
  }

  const pkg = 'packages' in update ? update.packages[0] : update
  return `chore(deps): ${pkg.level} update ${pkg.name} to v${pkg.newVersion.version}`
}
