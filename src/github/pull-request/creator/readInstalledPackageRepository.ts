import { readFile } from 'node:fs/promises'
import type { GitRepository } from '../../../git/GitRepository.js'
import { extractRepository } from '../../../package-json/extractRepository.js'
import { parsePackageJson } from '../../../package-json/parsePackageJson.js'

/**
 * Reads the repository declared in an installed dependency's manifest.
 * @param packageName - The dependency to look up under node_modules.
 * @returns The parsed repository if the manifest declares a supported URL.
 */
export const readInstalledPackageRepository = async (packageName: string): Promise<GitRepository | undefined> => {
  const packageJson = await readFile(`node_modules/${packageName}/package.json`, 'utf8')
  return extractRepository(parsePackageJson(packageJson))
}
