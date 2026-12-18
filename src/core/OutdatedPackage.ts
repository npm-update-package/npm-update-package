import type { DependencyType } from '../package-json/DependencyType.js'
import type { LockedPackageVersion } from '../package-manager/PackageManager.js'
import type { SemVer } from '../semver/SemVer.js'
import type { SemVerLevel } from '../semver/SemVerLevel.js'

export interface OutdatedPackage {
  name: string
  currentVersion: SemVer
  newVersion: SemVer
  level: SemVerLevel
  dependencyType: DependencyType
  /** Keeps an aligned update in its pull request group and preserves the unchanged side of the pair. */
  typeAlignment?: {
    groupName: string
    unchangedPackage?: LockedPackageVersion
  }
}
