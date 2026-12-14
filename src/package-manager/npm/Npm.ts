import type { Terminal } from '../../terminal/Terminal.js'
import type { LockedPackageVersion, PackageManager } from '../PackageManager.js'
import { installLockedVersion } from './installLockedVersion.js'
import { isNpmVersions } from './NpmVersions.js'

export class Npm implements PackageManager {
  private readonly terminal: Terminal

  readonly packageFile = 'package.json'
  readonly lockFile = 'package-lock.json'

  constructor (terminal: Terminal) {
    this.terminal = terminal
  }

  /**
   * Lists the published versions recorded by the npm registry.
   * @param packageName - The npm package name.
   * @returns The versions returned by npm.
   * @see https://docs.npmjs.com/cli/v8/commands/npm-view
   */
  async getVersions (packageName: string): Promise<string[]> {
    const output = await this.terminal.run('npm', 'info', packageName, 'versions', '--json')
    const versions: unknown = JSON.parse(output)

    if (!isNpmVersions(versions)) {
      throw new Error(`Failed to parse versions. versions=${JSON.stringify(versions)}`)
    }

    return versions
  }

  /**
   * Installs dependencies and optionally keeps a specific resolution in the lockfile.
   * @param lockedVersion - The exact release selected by a package rule, if any.
   * @see https://docs.npmjs.com/cli/v8/commands/npm-install
   */
  async install (lockedVersion?: LockedPackageVersion): Promise<void> {
    if (lockedVersion === undefined) {
      await this.terminal.run('npm', 'install')
      return
    }

    await installLockedVersion(this.terminal, this.packageFile, this.lockFile, lockedVersion)
  }
}
