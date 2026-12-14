import { runCommand } from '../../terminal/runCommand.js'
import type { PackageManager } from '../PackageManager.js'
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
   * Installs the dependencies declared in the current manifest.
   * @see https://docs.npmjs.com/cli/v8/commands/npm-install
   */
  async install (): Promise<void> {
    await runCommand('npm', 'install')
  }
}
