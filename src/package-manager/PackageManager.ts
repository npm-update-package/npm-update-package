export interface PackageManager {
  packageFile: string
  lockFile: string
  getVersions: (packageName: string) => Promise<string[]>
  /** Installs the dependencies declared in the current manifest. */
  install: () => Promise<void>
}
