import type { RunOptions } from 'npm-check-updates'
import type { OutdatedPackage } from '../core/OutdatedPackage.js'
import { canReadWrite } from '../file/canReadWrite.js'
import { logger } from '../logger/logger.js'
import type { Options } from '../options/Options.js'
import { readPackageJson } from '../package-json/readPackageJson.js'
import { checkTypePackageUpdates } from './checkTypePackageUpdates.js'
import { checkWithVersionConstraints } from './checkWithVersionConstraints.js'
import { createDepOptionValue } from './createDepOptionValue.js'
import { findTypePackagePairs } from './findTypePackagePairs.js'
import { getSelectedDependencyTypes } from './getSelectedDependencyTypes.js'
import type { PackageVersionRule } from './PackageVersionRule.js'
import { runNpmCheckUpdates } from './runNpmCheckUpdates.js'

/**
 * Finds available updates for the current project without writing the manifest.
 * @param options - The dependency sections, names to ignore, and type alignment settings.
 * @param rules - The compiled package rules in configuration order.
 * @returns The update candidates in the selected dependency sections.
 * @throws The manifest is invalid, the lockfile is inaccessible, or the update check fails.
 */
export const checkForUpdates = async (
  options: Pick<Options, 'alignTypes' | 'dependencyTypes' | 'ignorePackages' | 'packageRules'>,
  rules: readonly PackageVersionRule[] = []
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
  const { alignTypes, packageRules = [] } = options
  const pairs = alignTypes || packageRules.some(rule => rule.alignTypes === true)
    ? findTypePackagePairs(pkg, selectedTypes, ignorePackages, packageRules, alignTypes)
    : []
  if (rules.length === 0 && pairs.length === 0) {
    return await runNpmCheckUpdates(pkg, selectedTypes, checkOptions)
  }

  const parameters = { pkg, dependencyTypes: selectedTypes, ignorePackages, options: checkOptions, rules }
  const alignedNames = new Set(pairs.flatMap(({ runtime, types }) => [runtime, types]))
  const ordinary = await checkWithVersionConstraints(parameters, alignedNames)
  const aligned = pairs.length === 0 ? [] : await checkTypePackageUpdates(pairs, parameters)
  return [...ordinary, ...aligned]
}
