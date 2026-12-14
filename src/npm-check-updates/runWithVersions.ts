import type { RunOptions } from 'npm-check-updates'
import type { OutdatedPackage } from '../core/OutdatedPackage.js'
import type { DependencyType } from '../package-json/DependencyType.js'
import type { PackageMetadata } from '../package-json/PackageMetadata.js'
import { canApplyVersion } from './canApplyVersion.js'
import { runNpmCheckUpdates } from './runNpmCheckUpdates.js'
import { withVersionRegistry } from './withVersionRegistry.js'

/**
 * Checks or applies exact target versions using a temporary npm-check-updates registry.
 * @remarks The manifest is rewritten when `options.upgrade` is set.
 * @param pkg - The project manifest before the update.
 * @param dependencyTypes - The dependency sections to inspect, in lookup order.
 * @param options - The npm-check-updates options, including whether to rewrite the manifest.
 * @param versions - The exact target versions keyed by dependency name.
 * @returns The detected or applied updates that pass the downgrade check.
 */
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
