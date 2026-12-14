import type { RunOptions } from 'npm-check-updates'
import type { OutdatedPackage } from '../core/OutdatedPackage.js'
import { canReadWrite } from '../file/canReadWrite.js'
import { logger } from '../logger/logger.js'
import type { Options } from '../options/Options.js'
import { readPackageJson } from '../package-json/readPackageJson.js'
import { createDepOptionValue } from './createDepOptionValue.js'
import { getSelectedDependencyTypes } from './getSelectedDependencyTypes.js'
import { runNpmCheckUpdates } from './runNpmCheckUpdates.js'

/**
 * Checks for dependency updates and applies the selected update to the project manifest.
 */
export class NpmCheckUpdates {
  private readonly options: Options

  /**
   * Prepares the update checker for the current project.
   * @param options - The validated options for the update run.
   */
  constructor (options: Options) {
    this.options = options
  }

  /**
   * Finds available updates for the current project without writing the manifest.
   * @returns The update candidates in the selected dependency sections.
   * @throws The manifest is invalid, the lockfile is inaccessible, or the update check fails.
   */
  async check (): Promise<OutdatedPackage[]> {
    const pkg = await readPackageJson('./package.json')
    if (!await canReadWrite('package-lock.json')) {
      throw new Error('A readable and writable package-lock.json is required.')
    }

    const { dependencyTypes, ignorePackages } = this.options
    const dep = createDepOptionValue(dependencyTypes)
    logger.trace(`dep=${dep}`)
    const checkOptions: RunOptions = {
      jsonUpgraded: true,
      dep,
      ...(ignorePackages !== undefined && { reject: ignorePackages })
    }
    const selectedTypes = getSelectedDependencyTypes(dependencyTypes)
    return await runNpmCheckUpdates(pkg, selectedTypes, checkOptions)
  }

  /**
   * Writes one dependency update using the project manifest’s range format.
   * @param outdatedPackage - The candidate selected during the update check.
   * @returns The updates written to the manifest.
   */
  async update (outdatedPackage: OutdatedPackage): Promise<OutdatedPackage[]> {
    const { dependencyTypes } = this.options
    const pkg = await readPackageJson('./package.json')
    const updateOptions: RunOptions = {
      jsonUpgraded: true,
      dep: createDepOptionValue(dependencyTypes),
      filter: outdatedPackage.name,
      upgrade: true
    }
    const selectedTypes = getSelectedDependencyTypes(dependencyTypes)
    return await runNpmCheckUpdates(pkg, selectedTypes, updateOptions)
  }
}
