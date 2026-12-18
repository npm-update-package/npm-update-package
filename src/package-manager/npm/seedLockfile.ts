import { readFile, writeFile } from 'node:fs/promises'
import { runCommand } from '../../terminal/runCommand.js'
import type { LockedPackageVersion } from '../PackageManager.js'

/**
 * Writes an exact dependency version to the lockfile without installing packages.
 * @remarks Runs npm with install scripts disabled and restores the original manifest contents even if npm fails.
 * @param packageFile - The manifest path to save and restore.
 * @param lockedVersion - The first dependency name and exact version to lock.
 * @param additionalVersions - Any other dependency resolutions to lock together.
 */
export const seedLockfile = async (
  packageFile: string,
  lockedVersion: LockedPackageVersion,
  ...additionalVersions: LockedPackageVersion[]
): Promise<void> => {
  const specs = [lockedVersion, ...additionalVersions].map(({ name, version }) => `${name}@${version}`)
  const manifest = await readFile(packageFile)
  try {
    // Seed the lockfile with the allowed version before installing the manifest's range.
    await runCommand('npm', 'install', '--package-lock-only', '--ignore-scripts', '--', ...specs)
  } finally {
    await writeFile(packageFile, manifest)
  }
}
