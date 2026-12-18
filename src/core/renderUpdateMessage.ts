import { SemVerLevel } from '../semver/SemVerLevel.js'
import type { OutdatedPackage } from './OutdatedPackage.js'
import type { PackageUpdateGroup } from './PackageUpdateGroup.js'

const displayVersion = (pkg: OutdatedPackage): string =>
  pkg.level === SemVerLevel.Major ? `v${pkg.newVersion.major}` : `v${pkg.newVersion.version}`

/**
 * Formats the commit message and pull request title for the selected updates.
 * @param update - A dependency or a named group of updates.
 * @returns A message with a target version only when it applies to every update.
 */
export const renderUpdateMessage = (update: OutdatedPackage | PackageUpdateGroup): string => {
  if ('packages' in update && update.packages.length > 1) {
    const groupName = update.name.trim().replaceAll(/\s+/g, ' ')
    const [first] = update.packages
    const target = displayVersion(first)
    const message = `Update ${groupName}`
    if (update.packages.every(pkg => displayVersion(pkg) === target)) {
      return `${message} to ${target}`
    }
    // Mixed update levels can still resolve to the same exact version.
    const version = first.newVersion.version
    return update.packages.every(pkg => pkg.newVersion.version === version) ? `${message} to v${version}` : message
  }

  const pkg = 'packages' in update ? update.packages[0] : update
  return `Update dependency ${pkg.name} to ${displayVersion(pkg)}`
}
