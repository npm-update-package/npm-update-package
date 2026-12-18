import { logger } from '../logger/logger.js'
import type { OutdatedPackage } from './OutdatedPackage.js'
import type { OutdatedPackageResult } from './OutdatedPackageResult.js'
import type { PackageUpdateGroup } from './PackageUpdateGroup.js'

/**
 * Processes grouped and individual updates sequentially so their Git operations cannot overlap.
 * @param updates - The individual updates and groups to process.
 * @param processPackage - The operation for an individual update.
 * @param processGroup - The operation for a group of updates.
 * @returns The result for each package.
 */
export const processPackageUpdates = async (
  updates: readonly (OutdatedPackage | PackageUpdateGroup)[],
  processPackage: (outdatedPackage: OutdatedPackage) => Promise<OutdatedPackageResult>,
  processGroup: (group: PackageUpdateGroup) => Promise<OutdatedPackageResult[]>
): Promise<OutdatedPackageResult[]> => {
  const results: OutdatedPackageResult[] = []
  for (const update of updates) {
    if ('packages' in update) {
      results.push(...(await processGroup(update)))
    } else {
      logger.debug(`outdatedPackage=${JSON.stringify(update)}`)
      results.push(await processPackage(update))
    }
  }
  return results
}
