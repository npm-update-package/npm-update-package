import { readFile } from 'node:fs/promises'
import type { Options } from '../options/Options.js'
import type { PackageMetadata } from '../package-json/PackageMetadata.js'

/**
 * Reads only the configured Node.js version source.
 * @param pkg - The project manifest.
 * @param source - The manifest field or version file to read.
 * @returns The unvalidated setting, or undefined if the source is absent.
 */
export const readNodeVersion = async (pkg: PackageMetadata, source: Options['nodeVersionSource']): Promise<unknown> => {
  if (source === 'engines.node' || source === 'volta.node') {
    const settings = source === 'engines.node'
      ? ('engines' in pkg && pkg.engines)
      : ('volta' in pkg && pkg.volta)
    return typeof settings === 'object' && settings !== null && 'node' in settings ? settings.node : undefined
  }

  try {
    const value = await readFile(source, 'utf8')
    return value.trim()
  } catch (error) {
    if (error instanceof Error && 'code' in error && error.code === 'ENOENT') {
      return undefined
    }
    throw error
  }
}
