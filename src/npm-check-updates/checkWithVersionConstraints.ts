import type { RunOptions } from 'npm-check-updates'
import type { OutdatedPackage } from '../core/OutdatedPackage.js'
import type { DependencyType } from '../package-json/DependencyType.js'
import type { PackageMetadata } from '../package-json/PackageMetadata.js'
import type { Terminal } from '../terminal/Terminal.js'
import { collectConstrainedPackages } from './collectConstrainedPackages.js'
import { findPackageVersionRule } from './findPackageVersionRule.js'
import type { PackageVersionRule } from './PackageVersionRule.js'
import { resolveAllowedVersions } from './resolveAllowedVersions.js'
import { runNpmCheckUpdates } from './runNpmCheckUpdates.js'
import { runWithVersions } from './runWithVersions.js'

export const checkWithVersionConstraints = async ({
  pkg,
  dependencyTypes,
  ignorePackages,
  options,
  rules,
  terminal
}: {
  pkg: PackageMetadata
  dependencyTypes: readonly DependencyType[]
  ignorePackages: readonly string[] | undefined
  options: RunOptions
  rules: readonly PackageVersionRule[]
  terminal: Terminal
}): Promise<OutdatedPackage[]> => {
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
