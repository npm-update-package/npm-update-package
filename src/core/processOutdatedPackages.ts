import { logger } from '../logger/logger.js'
import type { OutdatedPackage } from './OutdatedPackage.js'
import type { OutdatedPackageResult } from './OutdatedPackageResult.js'

/**
 * Processes dependency updates sequentially so that file and Git operations do not overlap.
 * @param outdatedPackages - The candidates to process in order.
 * @param processPackage - The operation to run for each dependency.
 * @returns The results in the same order as the candidates.
 */
export const processOutdatedPackages = async (
  outdatedPackages: readonly OutdatedPackage[],
  processPackage: (outdatedPackage: OutdatedPackage) => Promise<OutdatedPackageResult>
): Promise<OutdatedPackageResult[]> => {
  const results: OutdatedPackageResult[] = []

  for (const outdatedPackage of outdatedPackages) {
    logger.debug(`outdatedPackage=${JSON.stringify(outdatedPackage)}`)
    const result = await processPackage(outdatedPackage)
    results.push(result)
  }

  return results
}
