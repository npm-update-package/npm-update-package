import type { Terminal } from '../../terminal/Terminal.js'
import type { LockedPackageVersion } from '../PackageManager.js'
import { seedLockfile } from './seedLockfile.js'
import { verifyLockedVersion } from './verifyLockedVersion.js'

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
