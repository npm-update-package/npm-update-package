import type { PackageVersionRule } from '../npm-check-updates/PackageVersionRule.js'
import type { PackageManager } from '../package-manager/PackageManager.js'
import type { OutdatedPackage } from './OutdatedPackage.js'

/**
 * Applies one manifest update and installs the resulting dependencies.
 * @param outdatedPackage - The update candidate to apply.
 * @param updateManifest - The function that writes the selected dependency update.
 * @param packageManager - The package manager used for installation.
 * @param rule - The matching rule, when the selected version must be recorded in the lockfile.
 * @throws The manifest update does not produce exactly one update, or package installation fails.
 */
export const updatePackage = async (
  outdatedPackage: OutdatedPackage,
  updateManifest: (candidate: OutdatedPackage, rule?: PackageVersionRule) => Promise<OutdatedPackage[]>,
  packageManager: Pick<PackageManager, 'install'>,
  rule?: PackageVersionRule
): Promise<void> => {
  const updatedPackages = rule === undefined
    ? await updateManifest(outdatedPackage)
    : await updateManifest(outdatedPackage, rule)

  if (updatedPackages.length !== 1) {
    throw new Error(`Failed to update ${outdatedPackage.name}.`)
  }

  if (rule === undefined) {
    await packageManager.install()
    return
  }

  await packageManager.install({ name: outdatedPackage.name, version: outdatedPackage.newVersion.version })
}
