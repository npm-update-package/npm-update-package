import type { PackageManager } from '../package-manager/PackageManager.js'
import type { OutdatedPackage } from './OutdatedPackage.js'

/**
 * Applies one manifest update and installs the resulting dependencies.
 * @param outdatedPackage - The update candidate to apply.
 * @param updateManifest - The function that writes the selected dependency update.
 * @param packageManager - The package manager used for installation.
 * @throws The manifest update does not produce exactly one update, or package installation fails.
 */
export const updatePackage = async (
  outdatedPackage: OutdatedPackage,
  updateManifest: (candidate: OutdatedPackage) => Promise<OutdatedPackage[]>,
  packageManager: Pick<PackageManager, 'install'>
): Promise<void> => {
  const updatedPackages = await updateManifest(outdatedPackage)

  if (updatedPackages.length !== 1) {
    throw new Error(`Failed to update ${outdatedPackage.name}.`)
  }

  await packageManager.install()
}
