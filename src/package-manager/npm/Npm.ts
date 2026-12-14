import type { Terminal } from '../../terminal/Terminal.js'
import type { PackageManager } from '../PackageManager.js'
import { getNpmVersions } from './getNpmVersions.js'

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
    return await getNpmVersions(this.terminal, packageName)
  }

  /**
   * Installs the dependencies declared in the current manifest.
   * @see https://docs.npmjs.com/cli/v8/commands/npm-install
   */
  async install (): Promise<void> {
    await this.terminal.run('npm', 'install')
  }
}
