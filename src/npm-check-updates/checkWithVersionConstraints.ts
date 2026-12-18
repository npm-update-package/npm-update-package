import type { OutdatedPackage } from '../core/OutdatedPackage.js'
import type { CheckWithVersionConstraintsOptions } from './CheckWithVersionConstraintsOptions.js'
import { collectConstrainedPackages } from './collectConstrainedPackages.js'
import { findPackageVersionRule } from './findPackageVersionRule.js'
import { resolveAllowedVersions } from './resolveAllowedVersions.js'
import { runNpmCheckUpdates } from './runNpmCheckUpdates.js'
import { runWithVersions } from './runWithVersions.js'

/**
 * Checks dependencies with package rules and combines the results with ordinary updates.
 * @param parameters - The manifest, selected dependency sections, ignored names, run options, and compiled rules.
 * @param excludedPackages - Packages handled by type alignment.
 * @returns The ordinary update candidates followed by the candidates selected under package rules.
 */
export const checkWithVersionConstraints = async (
  parameters: CheckWithVersionConstraintsOptions,
  excludedPackages: ReadonlySet<string>
): Promise<OutdatedPackage[]> => {
  const { pkg, dependencyTypes, ignorePackages, options, rules } = parameters
  const constrainedPackages = collectConstrainedPackages(pkg, dependencyTypes, rules, ignorePackages)
    .filter(({ name }) => !excludedPackages.has(name))

  const unconstrained = await runNpmCheckUpdates(pkg, dependencyTypes, {
    ...options,
    filter: name => !excludedPackages.has(name) && findPackageVersionRule(rules, name) === undefined
  })
  if (constrainedPackages.length === 0) {
    return unconstrained
  }

  const versions = await resolveAllowedVersions(constrainedPackages)
  const constrained = await runWithVersions(pkg, dependencyTypes, options, versions)
  return [...unconstrained, ...constrained]
}
