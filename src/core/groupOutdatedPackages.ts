import type { compilePackageGroupRules } from '../options/compilePackageGroupRules.js'
import type { OutdatedPackage } from './OutdatedPackage.js'
import type { PackageUpdateGroup } from './PackageUpdateGroup.js'

/**
 * Collects updates by their last matching group rule and keeps them in first-appearance order.
 * @param packages - The available updates.
 * @param rules - The compiled rules that set a group name.
 * @returns Named groups and individual updates in processing order.
 */
export const groupOutdatedPackages = (
  packages: readonly OutdatedPackage[],
  rules: ReturnType<typeof compilePackageGroupRules>
): Array<OutdatedPackage | PackageUpdateGroup> => {
  const groups = new Map<string, PackageUpdateGroup>()
  const updates: Array<OutdatedPackage | PackageUpdateGroup> = []
  for (const outdatedPackage of packages) {
    const groupName = outdatedPackage.typeAlignment?.groupName ??
      rules.findLast(({ matchesName }) => matchesName(outdatedPackage.name))?.groupName
    if (groupName === undefined) {
      updates.push(outdatedPackage)
      continue
    }
    const group = groups.get(groupName)
    if (group === undefined) {
      const newGroup: PackageUpdateGroup = { name: groupName, packages: [outdatedPackage] }
      groups.set(groupName, newGroup)
      updates.push(newGroup)
    } else {
      group.packages.push(outdatedPackage)
    }
  }
  return updates
}
