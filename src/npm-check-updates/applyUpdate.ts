import type { OutdatedPackage } from '../core/OutdatedPackage.js'
import type { DependencyType } from '../package-json/DependencyType.js'
import { readPackageJson } from '../package-json/readPackageJson.js'
import { createDepOptionValue } from './createDepOptionValue.js'
import { getSelectedDependencyTypes } from './getSelectedDependencyTypes.js'
import { runNpmCheckUpdates } from './runNpmCheckUpdates.js'

/**
 * Writes one dependency update using the project manifest’s range format.
 * @param outdatedPackage - The candidate selected during the update check.
 * @param dependencyTypes - The configured dependency sections to update.
 * @returns The updates written to the manifest.
 */
export const applyUpdate = async (outdatedPackage: OutdatedPackage, dependencyTypes: DependencyType[]): Promise<OutdatedPackage[]> => {
  const pkg = await readPackageJson('./package.json')
  return await runNpmCheckUpdates(pkg, getSelectedDependencyTypes(dependencyTypes), {
    jsonUpgraded: true,
    dep: createDepOptionValue(dependencyTypes),
    filter: outdatedPackage.name,
    upgrade: true
  })
}
