import type { OutdatedPackage } from './OutdatedPackage.js'

/** Updates selected for one named pull request. */
export interface PackageUpdateGroup {
  name: string
  packages: [OutdatedPackage, ...OutdatedPackage[]]
}
