import type { OutdatedPackage } from '../core/OutdatedPackage.js'
import { canReadWrite } from '../file/canReadWrite.js'
import { logger } from '../logger/logger.js'
import type { Options } from '../options/Options.js'
import { readPackageJson } from '../package-json/readPackageJson.js'
import { createDepOptionValue } from './createDepOptionValue.js'
import { getSelectedDependencyTypes } from './getSelectedDependencyTypes.js'
import { runNpmCheckUpdates } from './runNpmCheckUpdates.js'

/**
 * Finds available updates for the current project without writing the manifest.
 * @param options - The dependency sections and names to ignore.
 * @returns The update candidates in the selected dependency sections.
 * @throws The manifest is invalid, the lockfile is inaccessible, or the update check fails.
 */
export const checkForUpdates = async (options: Pick<Options, 'dependencyTypes' | 'ignorePackages'>): Promise<OutdatedPackage[]> => {
  const pkg = await readPackageJson('./package.json')
  if (!await canReadWrite('package-lock.json')) {
    throw new Error('A readable and writable package-lock.json is required.')
  }

  const { dependencyTypes, ignorePackages } = options
  const dep = createDepOptionValue(dependencyTypes)
  logger.trace(`dep=${dep}`)
  return await runNpmCheckUpdates(pkg, getSelectedDependencyTypes(dependencyTypes), {
    jsonUpgraded: true,
    dep,
    ...(ignorePackages !== undefined && { reject: ignorePackages })
  })
}
