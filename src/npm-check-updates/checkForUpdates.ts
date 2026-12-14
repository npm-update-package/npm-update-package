import type { RunOptions } from 'npm-check-updates'
import type { OutdatedPackage } from '../core/OutdatedPackage.js'
import { canReadWrite } from '../file/canReadWrite.js'
import { logger } from '../logger/logger.js'
import type { Options } from '../options/Options.js'
import { readPackageJson } from '../package-json/readPackageJson.js'
import { Terminal } from '../terminal/Terminal.js'
import { checkWithVersionConstraints } from './checkWithVersionConstraints.js'
import { createDepOptionValue } from './createDepOptionValue.js'
import { getSelectedDependencyTypes } from './getSelectedDependencyTypes.js'
import type { PackageVersionRule } from './PackageVersionRule.js'
import { runNpmCheckUpdates } from './runNpmCheckUpdates.js'

/**
 * Finds available updates for the current project without writing the manifest.
 * @param options - The dependency sections and names to ignore.
 * @param rules - The compiled package rules in configuration order.
 * @param terminal - The command runner for npm version lookups.
 * @returns The update candidates in the selected dependency sections.
 * @throws The manifest is invalid, the lockfile is inaccessible, or the update check fails.
 */
export const checkForUpdates = async (
  options: Pick<Options, 'dependencyTypes' | 'ignorePackages'>,
  rules: readonly PackageVersionRule[] = [],
  terminal = new Terminal()
): Promise<OutdatedPackage[]> => {
  const pkg = await readPackageJson('./package.json')
  if (!await canReadWrite('package-lock.json')) {
    throw new Error('A readable and writable package-lock.json is required.')
  }

  const { dependencyTypes, ignorePackages } = options
  const dep = createDepOptionValue(dependencyTypes)
  logger.trace(`dep=${dep}`)
  const checkOptions: RunOptions = {
    jsonUpgraded: true,
    dep,
    ...(ignorePackages !== undefined && { reject: ignorePackages })
  }
  const selectedTypes = getSelectedDependencyTypes(dependencyTypes)
  return rules.length === 0
    ? await runNpmCheckUpdates(pkg, selectedTypes, checkOptions)
    : await checkWithVersionConstraints({
      pkg,
      dependencyTypes: selectedTypes,
      ignorePackages,
      options: checkOptions,
      rules,
      terminal
    })
}
