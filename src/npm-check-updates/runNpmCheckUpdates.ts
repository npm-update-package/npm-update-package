import { run, type RunOptions } from 'npm-check-updates'
import type { OutdatedPackage } from '../core/OutdatedPackage.js'
import { logger } from '../logger/logger.js'
import type { DependencyType } from '../package-json/DependencyType.js'
import type { PackageMetadata } from '../package-json/PackageMetadata.js'
import { isNpmCheckUpdatesResult } from './NpmCheckUpdatesResult.js'
import { toOutdatedPackages } from './toOutdatedPackages.js'

/**
 * Runs npm-check-updates and converts its result to typed update candidates.
 * @param pkg - The project manifest before the update.
 * @param dependencyTypes - The dependency sections to inspect, in lookup order.
 * @param options - The npm-check-updates options, including whether to rewrite the manifest.
 * @param targets - Exact versions selected before npm-check-updates formats the manifest ranges.
 * @returns The detected or applied updates.
 * @throws The result is not a dependency-to-version map or cannot be mapped to update candidates.
 */
export const runNpmCheckUpdates = async (
  pkg: PackageMetadata,
  dependencyTypes: readonly DependencyType[],
  options: RunOptions,
  targets?: ReadonlyMap<string, string>
): Promise<OutdatedPackage[]> => {
  logger.trace(`pkg=${JSON.stringify(pkg)}`)

  // Preserve the previous default of excluding deprecated releases.
  const result = await run({ ...options, deprecated: false })
  logger.trace(`result=${JSON.stringify(result)}`)

  if (!isNpmCheckUpdatesResult(result)) {
    throw new Error(`npm-check-updates has outputted unexpected result. result=${JSON.stringify(result)}`)
  }

  // Keep only changes reported by npm-check-updates, but do not infer a release from a range like 7.8.x.
  const updates = targets === undefined
    ? result
    : Object.fromEntries(
      Object.entries(result).map(([name, range]) => [name, targets.get(name) ?? range])
    )
  return toOutdatedPackages(pkg, dependencyTypes, updates)
}
