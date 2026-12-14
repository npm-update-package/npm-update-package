import type { RunOptions } from 'npm-check-updates'
import type { OutdatedPackage } from '../core/OutdatedPackage.js'
import type { DependencyType } from '../package-json/DependencyType.js'
import { readPackageJson } from '../package-json/readPackageJson.js'
import { createDepOptionValue } from './createDepOptionValue.js'
import { getSelectedDependencyTypes } from './getSelectedDependencyTypes.js'
import type { PackageVersionRule } from './PackageVersionRule.js'
import { runNpmCheckUpdates } from './runNpmCheckUpdates.js'
import { runWithVersions } from './runWithVersions.js'

/**
 * Writes one dependency update using the project manifest’s range format.
 * @param outdatedPackage - The candidate selected during the update check.
 * @param dependencyTypes - The configured dependency sections to update.
 * @param rule - The matching package rule, if any. A rule uses the exact version selected during the check.
 * @returns The updates written to the manifest.
 */
export const applyUpdate = async (
  outdatedPackage: OutdatedPackage,
  dependencyTypes: DependencyType[],
  rule?: PackageVersionRule
): Promise<OutdatedPackage[]> => {
  const pkg = await readPackageJson('./package.json')
  const updateOptions: RunOptions = {
    jsonUpgraded: true,
    dep: createDepOptionValue(dependencyTypes),
    filter: outdatedPackage.name,
    upgrade: true
  }
  const selectedTypes = getSelectedDependencyTypes(dependencyTypes)
  return rule === undefined
    ? await runNpmCheckUpdates(pkg, selectedTypes, updateOptions)
    : await runWithVersions(pkg, selectedTypes, updateOptions, { [outdatedPackage.name]: outdatedPackage.newVersion.version })
}
