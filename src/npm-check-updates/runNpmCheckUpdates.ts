import { run, type RunOptions } from 'npm-check-updates'
import type { OutdatedPackage } from '../core/OutdatedPackage.js'
import { logger } from '../logger/logger.js'
import type { DependencyType } from '../package-json/DependencyType.js'
import type { PackageMetadata } from '../package-json/PackageMetadata.js'
import { isNpmCheckUpdatesResult } from './NpmCheckUpdatesResult.js'
import { toOutdatedPackages } from './toOutdatedPackages.js'

export const runNpmCheckUpdates = async (
  pkg: PackageMetadata,
  dependencyTypes: readonly DependencyType[],
  options: RunOptions
): Promise<OutdatedPackage[]> => {
  logger.trace(`pkg=${JSON.stringify(pkg)}`)

  // Preserve the previous default of excluding deprecated releases.
  const result = await run({ ...options, deprecated: false })
  logger.trace(`result=${JSON.stringify(result)}`)

  if (!isNpmCheckUpdatesResult(result)) {
    throw new Error(`npm-check-updates has outputted unexpected result. result=${JSON.stringify(result)}`)
  }

  return toOutdatedPackages(pkg, dependencyTypes, result)
}
