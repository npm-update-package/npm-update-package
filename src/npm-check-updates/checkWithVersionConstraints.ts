import type { OutdatedPackage } from '../core/OutdatedPackage.js'
import type { CheckWithVersionConstraintsOptions } from './CheckWithVersionConstraintsOptions.js'
import { collectConstrainedPackages } from './collectConstrainedPackages.js'
import { findPackageVersionRule } from './findPackageVersionRule.js'
import { resolveAllowedVersions } from './resolveAllowedVersions.js'
import { runNpmCheckUpdates } from './runNpmCheckUpdates.js'
import { runWithVersions } from './runWithVersions.js'

/**
 * Checks dependencies with package rules and combines the results with ordinary updates.
 * @param parameters - The manifest, selected dependency sections, ignored names, run options, compiled rules, and command runner.
 * @returns The ordinary update candidates followed by the candidates selected under package rules.
 */
export const checkWithVersionConstraints = async (parameters: CheckWithVersionConstraintsOptions): Promise<OutdatedPackage[]> => {
  const { pkg, dependencyTypes, ignorePackages, options, rules, terminal } = parameters
  const constrainedPackages = collectConstrainedPackages(pkg, dependencyTypes, rules, ignorePackages)

  const unconstrained = await runNpmCheckUpdates(pkg, dependencyTypes, {
    ...options,
    filter: name => findPackageVersionRule(rules, name) === undefined
  })
  if (constrainedPackages.length === 0) {
    return unconstrained
  }

  const versions = await resolveAllowedVersions(terminal, constrainedPackages)
  const constrained = await runWithVersions(pkg, dependencyTypes, options, versions)
  return [...unconstrained, ...constrained]
}
