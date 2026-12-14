/**
 * An exact dependency resolution that the package manager must keep in the lockfile.
 */
export interface LockedPackageVersion {
  name: string
  version: string
}

export interface PackageManager {
  packageFile: string
  lockFile: string
  getVersions: (packageName: string) => Promise<string[]>
  /**
   * Installs the current manifest and keeps the requested exact resolution when one is supplied.
   */
  install: (lockedVersion?: LockedPackageVersion) => Promise<void>
}
