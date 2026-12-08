import type { OutdatedPackage } from './OutdatedPackage.js'

export type OutdatedPackageResult =
  | {
    status: 'created' | 'skipped'
    outdatedPackage: OutdatedPackage
  }
  | {
    status: 'failed'
    outdatedPackage: OutdatedPackage
    error: unknown
  }
