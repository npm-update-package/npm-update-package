import type { OutdatedPackage } from '../../core/OutdatedPackage.js'
import type { OutdatedPackageResult } from '../../core/OutdatedPackageResult.js'
import { logger } from '../../logger/logger.js'

export const skipUpdate = (outdatedPackage: OutdatedPackage, reason: string): OutdatedPackageResult => {
  logger.info(`Skip ${outdatedPackage.name} because ${reason}.`)
  return { status: 'skipped', outdatedPackage }
}
