import type { OutdatedPackage } from '../core/OutdatedPackage.js'
import { logger } from '../logger/logger.js'
import type { DependencyType } from '../package-json/DependencyType.js'
import type { PackageMetadata } from '../package-json/PackageMetadata.js'
import type { NpmCheckUpdatesResult } from './NpmCheckUpdatesResult.js'
import { toOutdatedPackage } from './toOutdatedPackage.js'

export const toOutdatedPackages = (
  pkg: PackageMetadata,
  dependencyTypes: readonly DependencyType[],
  result: NpmCheckUpdatesResult
): OutdatedPackage[] => {
  const resultEntries = Object.entries(result)
  logger.trace(`resultEntries=${JSON.stringify(resultEntries)}`)

  const outdatedPackages = resultEntries
    .map(([name, version]) => toOutdatedPackage(pkg, dependencyTypes, name, version))
    .filter(outdatedPackage => outdatedPackage !== undefined)
  logger.trace(`outdatedPackages=${JSON.stringify(outdatedPackages)}`)

  if (resultEntries.length !== outdatedPackages.length) {
    throw new Error(`Failed to running npm-check-updates. result=${JSON.stringify(result)}`)
  }

  return outdatedPackages
}
