import { partial, record, string } from 'io-ts'
import { readFile } from 'node:fs/promises'
import type { LockedPackageVersion } from '../PackageManager.js'

const LockedPackages = record(string, partial({ version: string }))
const LockFile = partial({
  packages: LockedPackages,
  dependencies: LockedPackages
})

/**
 * Checks the top-level resolution of a dependency in modern and legacy npm lockfiles.
 * @param path - The path to the npm lockfile.
 * @param lockedVersion - The dependency name and exact version to lock.
 * @throws The lockfile cannot be read or the dependency is missing or resolved to a different version.
 */
export const verifyLockedVersion = async (path: string, lockedVersion: LockedPackageVersion): Promise<void> => {
  const { name, version } = lockedVersion
  const lockFile: unknown = JSON.parse(await readFile(path, 'utf8'))
  const resolved = LockFile.is(lockFile)
    ? (lockFile.packages?.[`node_modules/${name}`] ?? lockFile.dependencies?.[name])
    : undefined
  if (resolved?.version !== version) {
    throw new Error(`Failed to lock ${name} to ${version}.`)
  }
}
