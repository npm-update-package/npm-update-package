import { ExecaError } from 'execa'
import { logger } from '../logger/logger.js'
import { getReleaseAgeCutoff } from '../package-manager/npm/getReleaseAgeCutoff.js'
import type { Terminal } from '../terminal/Terminal.js'
import type { ConstrainedPackage } from './ConstrainedPackage.js'
import { resolveAllowedVersion } from './resolveAllowedVersion.js'

/**
 * Resolves constrained dependencies to their newest eligible stable releases.
 * @remarks A candidate must be newer than the declaration minimum, satisfy the rule, meet the configured npm release age, and have no deprecation notice.
 * @param terminal - The command runner for the target project.
 * @param constrainedPackages - The dependency declarations and their version predicates.
 * @returns The exact target versions by name. Dependencies with no eligible upgrade or a failed npm lookup are omitted.
 */
export const resolveAllowedVersions = async (
  terminal: Terminal,
  constrainedPackages: readonly ConstrainedPackage[]
): Promise<Record<string, string>> => {
  const cutoff = await getReleaseAgeCutoff(terminal)
  const selectedVersions: Record<string, string> = Object.create(null) as Record<string, string>

  for (const dependency of constrainedPackages) {
    try {
      const version = await resolveAllowedVersion(terminal, dependency, cutoff)
      if (version !== undefined) {
        selectedVersions[dependency.name] = version
      }
    } catch (error) {
      if (!(error instanceof ExecaError) || error.exitCode === undefined) {
        throw error
      }
      logger.warn(`Could not look up an allowed version for ${dependency.name}. ${error.shortMessage}`)
    }
  }

  return selectedVersions
}
