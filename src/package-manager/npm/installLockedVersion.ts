import type { Terminal } from '../../terminal/Terminal.js'
import type { LockedPackageVersion } from '../PackageManager.js'
import { seedLockfile } from './seedLockfile.js'
import { verifyLockedVersion } from './verifyLockedVersion.js'

/**
 * Installs the manifest dependencies with one dependency resolved to an exact version.
 * @remarks Seeds the lockfile before installing, then checks that npm retained the selected version.
 * @param terminal - The command runner for the target project.
 * @param packageFile - The manifest whose range declarations to preserve.
 * @param lockFile - The lockfile to verify after installation.
 * @param lockedVersion - The dependency name and exact version to lock.
 * @throws The installation fails or the lockfile does not contain the selected version.
 */
export const installLockedVersion = async (
  terminal: Terminal,
  packageFile: string,
  lockFile: string,
  lockedVersion: LockedPackageVersion
): Promise<void> => {
  await seedLockfile(terminal, packageFile, lockedVersion)
  await terminal.run('npm', 'install')
  await verifyLockedVersion(lockFile, lockedVersion)
}
