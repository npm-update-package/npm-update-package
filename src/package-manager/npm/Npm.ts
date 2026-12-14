import { runCommand } from '../../terminal/runCommand.js'
import type { LockedPackageVersion, PackageManager } from '../PackageManager.js'
import { installLockedVersion } from './installLockedVersion.js'
import { getNpmVersions } from './getNpmVersions.js'

export class Npm implements PackageManager {
  readonly packageFile = 'package.json'
  readonly lockFile = 'package-lock.json'

  /**
   * Lists the published versions recorded by the npm registry.
   * @param packageName - The npm package name.
   * @returns The versions returned by npm.
   * @see https://docs.npmjs.com/cli/v8/commands/npm-view
   */
  async getVersions (packageName: string): Promise<string[]> {
    return await getNpmVersions(packageName)
  }

  /**
   * Installs dependencies and optionally keeps a specific resolution in the lockfile.
   * @param lockedVersion - The exact release selected by a package rule, if any.
   * @see https://docs.npmjs.com/cli/v8/commands/npm-install
   */
  async install (lockedVersion?: LockedPackageVersion): Promise<void> {
    if (lockedVersion === undefined) {
      await runCommand('npm', 'install')
      return
    }

    await installLockedVersion(this.packageFile, this.lockFile, lockedVersion)
  }
}
