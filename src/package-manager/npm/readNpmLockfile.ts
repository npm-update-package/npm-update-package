import { readFile } from 'node:fs/promises'
import { NpmLockfile, type NpmLockfileContents } from './NpmLockfile.js'

/**
 * Reads the dependency resolution data from an npm lockfile.
 * @param path - The path to the npm lockfile.
 * @returns The parsed lockfile, or `undefined` when it has an unsupported shape.
 * @throws The file cannot be read or contains invalid JSON.
 */
export const readNpmLockfile = async (path: string): Promise<NpmLockfileContents | undefined> => {
  const data: unknown = JSON.parse(await readFile(path, 'utf8'))
  return NpmLockfile.is(data) ? data : undefined
}
