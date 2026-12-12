import { partial, record, string } from 'io-ts'
import { readFile, writeFile } from 'node:fs/promises'
import type { Terminal } from '../../terminal/Terminal.js'
import type { LockedPackageVersion, PackageManager } from '../PackageManager.js'
import { isNpmVersions } from './NpmVersions.js'

const LockedPackages = record(string, partial({ version: string }))
const LockFile = partial({
  packages: LockedPackages,
  dependencies: LockedPackages
})

export class Npm implements PackageManager {
  private readonly terminal: Terminal

  readonly packageFile = 'package.json'
  readonly lockFile = 'package-lock.json'

  constructor (terminal: Terminal) {
    this.terminal = terminal
  }

  /**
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
   * @param lockedVersion - The exact release selected by a package rule, if any.
   * @see https://docs.npmjs.com/cli/v8/commands/npm-install
   */
  async install (lockedVersion?: LockedPackageVersion): Promise<void> {
    if (lockedVersion === undefined) {
      await this.terminal.run('npm', 'install')
      return
    }

    const { name, version } = lockedVersion
    const manifest = await readFile(this.packageFile)
    try {
      // Seed the lockfile with the allowed version before installing the manifest's range.
      await this.terminal.run('npm', 'install', '--package-lock-only', '--ignore-scripts', '--', `${name}@${version}`)
    } finally {
      await writeFile(this.packageFile, manifest)
    }

    await this.terminal.run('npm', 'install')
    const lockFile: unknown = JSON.parse(await readFile(this.lockFile, 'utf8'))
    const resolved = LockFile.is(lockFile)
      ? (lockFile.packages?.[`node_modules/${name}`] ?? lockFile.dependencies?.[name])
      : undefined
    if (resolved?.version !== version) {
      throw new Error(`Failed to lock ${name} to ${version}.`)
    }
  }
}
