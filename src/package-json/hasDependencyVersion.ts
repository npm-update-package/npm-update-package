import { coerce } from 'semver'
import type { OutdatedPackage } from '../core/OutdatedPackage.js'
import type { PackageMetadata } from './PackageMetadata.js'

/**
 * Checks whether a manifest declares the selected dependency version.
 * @param manifest - The package manifest to inspect.
 * @param outdatedPackage - The dependency section, name, and version to match.
 * @returns Whether the declared version has the expected semantic version, including its prerelease identifier.
 */
export const hasDependencyVersion = (manifest: PackageMetadata, outdatedPackage: OutdatedPackage): boolean => {
  const { name, dependencyType, newVersion } = outdatedPackage
  const version = manifest[dependencyType]?.[name]
  return typeof version === 'string' && coerce(version, { includePrerelease: true })?.version === newVersion.version
}
