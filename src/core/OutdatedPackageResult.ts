import type { OutdatedPackage } from './OutdatedPackage.js'

export type OutdatedPackageResult =
  | {
    status: 'created' | 'updated' | 'skipped'
    outdatedPackage: OutdatedPackage
  }
  | {
    status: 'failed'
    outdatedPackage: OutdatedPackage
    error: unknown
  }
