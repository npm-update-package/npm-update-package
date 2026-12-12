import { readFile, writeFile } from 'node:fs/promises'
import type { Terminal } from '../../terminal/Terminal.js'
import type { LockedPackageVersion } from '../PackageManager.js'

export const seedLockfile = async (
  terminal: Terminal,
  packageFile: string,
  { name, version }: LockedPackageVersion
): Promise<void> => {
  const manifest = await readFile(packageFile)
  try {
    // Seed the lockfile with the allowed version before installing the manifest's range.
    await terminal.run('npm', 'install', '--package-lock-only', '--ignore-scripts', '--', `${name}@${version}`)
  } finally {
    await writeFile(packageFile, manifest)
  }
}
