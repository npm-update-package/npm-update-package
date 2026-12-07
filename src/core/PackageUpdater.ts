import type { NpmCheckUpdates } from '../npm-check-updates/NpmCheckUpdates.js'
import type { PackageManager } from '../package-manager/PackageManager.js'
import type { OutdatedPackage } from './OutdatedPackage.js'

export class PackageUpdater {
  private readonly packageManager: PackageManager
  private readonly ncu: NpmCheckUpdates

  constructor ({
    packageManager,
    ncu
  }: {
    packageManager: PackageManager
    ncu: NpmCheckUpdates
  }) {
    this.packageManager = packageManager
    this.ncu = ncu
  }

  /**
   * Updates a dependency in the manifest and installs dependencies to refresh the lockfile.
   * @param outdatedPackage - The dependency update requested by the strategy.
   * @param requiresExactVersion - Whether to reject a version that differs from the selected candidate.
   * @throws If the manifest update does not report exactly one dependency or reports a different required version.
   */
  async update (outdatedPackage: OutdatedPackage, requiresExactVersion = false): Promise<void> {
    const updatedPackages = await this.ncu.update(outdatedPackage)

    if (updatedPackages.length !== 1) {
      throw new Error(`Failed to update ${outdatedPackage.name}.`)
    }

    if (requiresExactVersion && updatedPackages[0]?.newVersion.version !== outdatedPackage.newVersion.version) {
      throw new Error(`The selected version for ${outdatedPackage.name} changed. Run the update again.`)
    }

    await this.packageManager.install()
  }
}
