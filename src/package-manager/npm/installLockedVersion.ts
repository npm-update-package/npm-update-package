import { runCommand } from '../../terminal/runCommand.js'
import type { LockedPackageVersion } from '../PackageManager.js'
import { seedLockfile } from './seedLockfile.js'
import { verifyLockedVersion } from './verifyLockedVersion.js'

/**
 * Installs the manifest dependencies with one dependency resolved to an exact version.
 * @remarks Seeds the lockfile before installing, then checks that npm retained the selected version.
 * @param packageFile - The manifest whose range declarations to preserve.
 * @param lockFile - The lockfile to verify after installation.
 * @param lockedVersion - The first dependency name and exact version to lock.
 * @param additionalVersions - Any other dependency resolutions to lock together.
 * @throws The installation fails or the lockfile does not contain the selected version.
 */
export const installLockedVersion = async (
  packageFile: string,
  lockFile: string,
  lockedVersion: LockedPackageVersion,
  ...additionalVersions: LockedPackageVersion[]
): Promise<void> => {
  await seedLockfile(packageFile, lockedVersion, ...additionalVersions)
  await runCommand('npm', 'install')
  for (const version of [lockedVersion, ...additionalVersions]) {
    await verifyLockedVersion(lockFile, version)
  }
}
