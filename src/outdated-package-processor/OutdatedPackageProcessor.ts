import type { OutdatedPackage } from '../core/OutdatedPackage.js'
import type { OutdatedPackageResult } from '../core/OutdatedPackageResult.js'

export interface OutdatedPackageProcessor {
  /**
   * Don't run in parallel because it includes file operations.
   */
  process: (outdatedPackage: OutdatedPackage) => Promise<OutdatedPackageResult>
}
