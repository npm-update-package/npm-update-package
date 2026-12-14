import type { OutdatedPackage } from '../core/OutdatedPackage.js'
import type { OutdatedPackageResult } from '../core/OutdatedPackageResult.js'
import { logger } from '../logger/logger.js'

/**
 * Updates the dependency and converts an update error into a failed result.
 * @param updateDependency - The function that updates the package files.
 * @param outdatedPackage - The dependency update to apply.
 * @returns A failed result if the update throws, or undefined if it succeeds.
 */
export const tryUpdateDependency = async (
  updateDependency: (outdatedPackage: OutdatedPackage) => Promise<void>,
  outdatedPackage: OutdatedPackage
): Promise<OutdatedPackageResult | undefined> => {
  try {
    await updateDependency(outdatedPackage)
    return undefined
  } catch (error) {
    logger.error(error)
    return { status: 'failed', outdatedPackage, error }
  }
}
