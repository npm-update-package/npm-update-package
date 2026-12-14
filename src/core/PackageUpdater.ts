import type { NpmCheckUpdates } from '../npm-check-updates/NpmCheckUpdates.js'
import type { PackageManager } from '../package-manager/PackageManager.js'
import type { OutdatedPackage } from './OutdatedPackage.js'

/**
 * Applies an update candidate to the project manifest and installs the resulting dependencies.
 */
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
   * Applies a dependency update and locks the selected version when a package rule applies.
   * @param outdatedPackage - The update candidate to apply.
   * @throws The manifest update does not produce exactly one update, or package installation fails.
   */
  async update (outdatedPackage: OutdatedPackage): Promise<void> {
    const updatedPackages = await this.ncu.update(outdatedPackage)

    if (updatedPackages.length !== 1) {
      throw new Error(`Failed to update ${outdatedPackage.name}.`)
    }

    if (this.ncu.hasVersionConstraint(outdatedPackage.name)) {
      await this.packageManager.install({
        name: outdatedPackage.name,
        version: outdatedPackage.newVersion.version
      })
    } else {
      await this.packageManager.install()
    }
  }
}
