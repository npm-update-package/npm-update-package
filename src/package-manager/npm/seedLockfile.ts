import { readFile, writeFile } from 'node:fs/promises'
import { runCommand } from '../../terminal/runCommand.js'
import type { LockedPackageVersion } from '../PackageManager.js'

/**
 * Writes an exact dependency version to the lockfile without installing packages.
 * @remarks Runs npm with install scripts disabled and restores the original manifest contents even if npm fails.
 * @param packageFile - The manifest path to save and restore.
 * @param lockedVersion - The dependency name and exact version to lock.
 */
export const seedLockfile = async (
  packageFile: string,
  lockedVersion: LockedPackageVersion
): Promise<void> => {
  const { name, version } = lockedVersion
  const manifest = await readFile(packageFile)
  try {
    // Seed the lockfile with the allowed version before installing the manifest's range.
    await runCommand('npm', 'install', '--package-lock-only', '--ignore-scripts', '--', `${name}@${version}`)
  } finally {
    await writeFile(packageFile, manifest)
  }
}
