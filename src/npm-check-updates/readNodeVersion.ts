import { readFile } from 'node:fs/promises'
import type { PackageMetadata } from '../package-json/PackageMetadata.js'

/**
 * Reads the first Node.js setting from .nvmrc, .node-version or volta.node.
 * @param pkg - The project manifest.
 * @returns The unvalidated setting, or undefined when no source specifies a version.
 */
export const readNodeVersion = async (pkg: PackageMetadata): Promise<unknown> => {
  for (const file of ['.nvmrc', '.node-version']) {
    try {
      const value = await readFile(file, 'utf8')
      return value.trim()
    } catch (error) {
      if (!(error instanceof Error && 'code' in error && error.code === 'ENOENT')) {
        throw error
      }
    }
  }

  return 'volta' in pkg && typeof pkg.volta === 'object' && pkg.volta !== null && 'node' in pkg.volta ? pkg.volta.node : undefined
}
