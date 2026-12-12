import type { RunOptions } from 'npm-check-updates'
import type { OutdatedPackage } from '../core/OutdatedPackage.js'
import type { DependencyType } from '../package-json/DependencyType.js'
import type { PackageMetadata } from '../package-json/PackageMetadata.js'
import { canApplyVersion } from './canApplyVersion.js'
import { runNpmCheckUpdates } from './runNpmCheckUpdates.js'
import { withVersionRegistry } from './withVersionRegistry.js'

export const runWithVersions = async (
  pkg: PackageMetadata,
  dependencyTypes: readonly DependencyType[],
  options: RunOptions,
  versions: Record<string, string>
): Promise<OutdatedPackage[]> => {
  const names = new Set(Object.entries(versions)
    .filter(([name, version]) => canApplyVersion(pkg, name, version, dependencyTypes))
    .map(([name]) => name))
  if (names.size === 0) {
    return []
  }

  return await withVersionRegistry(versions, async registry => await runNpmCheckUpdates(pkg, dependencyTypes, {
    ...options,
    filter: name => names.has(name),
    registry,
    registryType: 'json'
  }))
}
