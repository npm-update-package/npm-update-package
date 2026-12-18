import type { PackageUpdateGroup } from '../core/PackageUpdateGroup.js'
import type { DependencyType } from '../package-json/DependencyType.js'
import { readPackageJson } from '../package-json/readPackageJson.js'
import { installLockedVersion } from '../package-manager/npm/installLockedVersion.js'
import { createDepOptionValue } from './createDepOptionValue.js'
import { getSelectedDependencyTypes } from './getSelectedDependencyTypes.js'
import { runWithVersions } from './runWithVersions.js'

/**
 * Applies every selected version in a group and installs them together.
 * @param group - The updates to write to the manifest and lockfile.
 * @param dependencyTypes - The configured dependency sections.
 * @param packageFile - The project manifest path.
 * @param lockFile - The npm lockfile path.
 * @throws The manifest update cannot apply the entire group or the installation fails.
 */
export const applyPackageGroup = async (
  group: PackageUpdateGroup,
  dependencyTypes: DependencyType[],
  packageFile: string,
  lockFile: string
): Promise<void> => {
  const pkg = await readPackageJson(packageFile)
  const versions = Object.fromEntries(group.packages.map(({ name, newVersion }) => [name, newVersion.version]))
  const applied = await runWithVersions(pkg, getSelectedDependencyTypes(dependencyTypes), {
    jsonUpgraded: true,
    dep: createDepOptionValue(dependencyTypes),
    upgrade: true
  }, versions)
  if (applied.length !== group.packages.length) {
    throw new Error(`Failed to update all packages in ${group.name}.`)
  }

  const [first, ...rest] = group.packages
  const remainingVersions = rest.map(({ name, newVersion }) => ({ name, version: newVersion.version }))
  const unchangedPackages = group.packages.flatMap(({ typeAlignment }) =>
    typeAlignment?.unchangedPackage === undefined ? [] : [typeAlignment.unchangedPackage]
  )
  await installLockedVersion(
    packageFile, lockFile, { name: first.name, version: first.newVersion.version },
    ...remainingVersions, ...unchangedPackages
  )
}
