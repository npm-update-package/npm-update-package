import { ExecaError } from 'execa'
import { satisfies } from 'semver'
import type { OutdatedPackage } from '../core/OutdatedPackage.js'
import { logger } from '../logger/logger.js'
import { findLockedVersion } from '../package-manager/npm/findLockedVersion.js'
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
    try {
      const selection = await resolveTypePackagePair(pair, parameters, lockfile, cutoff)
      if (selection === undefined) {
        continue
      }
      const versions = Object.fromEntries(selection.updates.map(({ name, version }) => [name, version]))
      const candidates = await runWithVersions(pkg, dependencyTypes, options, versions)
      if (candidates.length === 0 || candidates.some(({ name, newVersion }) => versions[name] !== newVersion.version)) {
        continue
      }

      // npm-check-updates omits an unchanged range such as 7.x even when we selected 7.8.6.
      const omitted = selection.updates.find(update => candidates.every(candidate => candidate.name !== update.name))
      if (omitted !== undefined) {
        const { name, version } = omitted
        const rangesAllowTarget = dependencyTypes.every(type => {
          const range = pkg[type]?.[name]
          return range === undefined || satisfies(version, range)
        })
        if (!rangesAllowTarget || findLockedVersion(lockfile, name) !== version) {
          continue
        }
      }

      const unchangedPackage = omitted ?? selection.unchangedPackage
      results.push(...candidates.map(candidate => ({
        ...candidate,
        typeAlignment: { groupName, ...(unchangedPackage !== undefined && { unchangedPackage }) }
      })))
    } catch (error) {
      if (!(error instanceof ExecaError) || error.exitCode === undefined) {
        throw error
      }
      logger.warn(`Could not align ${runtime} and ${types}. ${error.shortMessage}`)
    }
  }
  return results
}
