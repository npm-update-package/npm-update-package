import type { LockedPackageVersion } from '../PackageManager.js'
import { findLockedVersion } from './findLockedVersion.js'
import { readNpmLockfile } from './readNpmLockfile.js'

/**
 * Checks the top-level resolution of a dependency in modern and legacy npm lockfiles.
 * @param path - The path to the npm lockfile.
 * @param lockedVersion - The dependency name and exact version to lock.
 * @throws The lockfile cannot be read or the dependency is missing or resolved to a different version.
 */
export const verifyLockedVersion = async (path: string, lockedVersion: LockedPackageVersion): Promise<void> => {
  const { name, version } = lockedVersion
  const lockfile = await readNpmLockfile(path)
  if (findLockedVersion(lockfile, name) !== version) {
    throw new Error(`Failed to lock ${name} to ${version}.`)
  }
}
