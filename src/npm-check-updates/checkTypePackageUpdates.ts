import { ExecaError } from 'execa'
import type { OutdatedPackage } from '../core/OutdatedPackage.js'
import { logger } from '../logger/logger.js'
import { getReleaseAgeCutoff } from '../package-manager/npm/getReleaseAgeCutoff.js'
import { readNpmLockfile } from '../package-manager/npm/readNpmLockfile.js'
import type { CheckWithVersionConstraintsOptions } from './CheckWithVersionConstraintsOptions.js'
import { resolveTypePackagePair } from './resolveTypePackagePair.js'
import { runWithVersions } from './runWithVersions.js'
import type { TypePackagePair } from './TypePackagePair.js'

/**
 * Selects aligned update candidates and gives both dependencies a common pull request group.
 * @param pairs - The runtime and type definition packages selected for alignment.
 * @param parameters - The manifest, CLI options, and compiled rules.
 * @returns Update candidates whose selected versions can all be applied.
 */
export const checkTypePackageUpdates = async (
  pairs: readonly TypePackagePair[],
  parameters: CheckWithVersionConstraintsOptions
): Promise<OutdatedPackage[]> => {
  const [lockfile, cutoff] = await Promise.all([readNpmLockfile('package-lock.json'), getReleaseAgeCutoff()])
  const results: OutdatedPackage[] = []
  const { pkg, dependencyTypes, options } = parameters
  for (const pair of pairs) {
    const { runtime, types, groupName } = pair
    if (groupName === undefined) {
      logger.warn(`Skipping type alignment for ${runtime} and ${types} because their group names differ.`)
      continue
    }

    try {
      const selection = await resolveTypePackagePair(pair, parameters, lockfile, cutoff)
      if (selection === undefined) {
        continue
      }
      const versions = Object.fromEntries(selection.updates.map(({ name, version }) => [name, version]))
      const candidates = await runWithVersions(pkg, dependencyTypes, options, versions)
      if (selection.updates.every(({ name, version }) =>
        candidates.some(candidate => candidate.name === name && candidate.newVersion.version === version))) {
        const { unchangedPackage } = selection
        results.push(...candidates.map(candidate => ({
          ...candidate,
          typeAlignment: { groupName, ...(unchangedPackage !== undefined && { unchangedPackage }) }
        })))
      }
    } catch (error) {
      if (!(error instanceof ExecaError) || error.exitCode === undefined) {
        throw error
      }
      logger.warn(`Could not align ${runtime} and ${types}. ${error.shortMessage}`)
    }
  }
  return results
}
