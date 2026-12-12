import { partial, record, string } from 'io-ts'
import { readFile } from 'node:fs/promises'
import type { LockedPackageVersion } from '../PackageManager.js'

const LockedPackages = record(string, partial({ version: string }))
const LockFile = partial({
  packages: LockedPackages,
  dependencies: LockedPackages
})

export const verifyLockedVersion = async (path: string, { name, version }: LockedPackageVersion): Promise<void> => {
  const lockFile: unknown = JSON.parse(await readFile(path, 'utf8'))
  const resolved = LockFile.is(lockFile)
    ? (lockFile.packages?.[`node_modules/${name}`] ?? lockFile.dependencies?.[name])
    : undefined
  if (resolved?.version !== version) {
    throw new Error(`Failed to lock ${name} to ${version}.`)
  }
}
