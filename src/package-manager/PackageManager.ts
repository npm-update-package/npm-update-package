export interface LockedPackageVersion {
  name: string
  version: string
}

export interface PackageManager {
  packageFile: string
  lockFile: string
  getVersions: (packageName: string) => Promise<string[]>
  install: (lockedVersion?: LockedPackageVersion) => Promise<void>
}
