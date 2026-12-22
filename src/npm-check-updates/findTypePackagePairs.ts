import { logger } from '../logger/logger.js'
import { compileBooleanPackageRules } from '../options/compileBooleanPackageRules.js'
import { compilePackageGroupRules } from '../options/compilePackageGroupRules.js'
import type { PackageRuleConfig } from '../options/PackageRules.js'
import type { PatternMatcher } from '../options/PatternMatcher.js'
import type { DependencyType } from '../package-json/DependencyType.js'
import type { PackageMetadata } from '../package-json/PackageMetadata.js'
import { findDependencyDeclaration } from './findDependencyDeclaration.js'
import { getMinimumVersion } from './getMinimumVersion.js'
import type { TypePackagePair } from './TypePackagePair.js'

/**
 * Chooses a group name that cannot absorb packages from an explicit group.
 * @param runtime - The runtime package name.
 * @param reservedGroups - Group names from the configured rules.
 * @returns An unused group name for the pair.
 */
const inferGroupName = (runtime: string, reservedGroups: ReadonlySet<string | undefined>): string => {
  let name = runtime
  let suffix = 1
  while (reservedGroups.has(name)) {
    name = `${runtime} types ${suffix}`
    suffix++
  }
  return name
}

/**
 * Finds unambiguous runtime and DefinitelyTyped pairs among selected dependencies.
 * @param pkg - The project manifest.
 * @param dependencyTypes - Dependency sections selected for updates.
 * @param isExcluded - Checks whether to skip a package before registry lookup.
 * @param rules - Package rules in configuration order.
 * @param shouldAlignByDefault - The default alignment setting for pairs without an override.
 * @returns Pairs eligible for alignment with their shared group names.
 */
export const findTypePackagePairs = (
  pkg: PackageMetadata,
  dependencyTypes: readonly DependencyType[],
  isExcluded: PatternMatcher,
  rules: readonly PackageRuleConfig[],
  shouldAlignByDefault: boolean
): TypePackagePair[] => {
  const names = new Set(dependencyTypes.flatMap(type => Object.keys(pkg[type] ?? {})))
  const applicable = new Set([...names].filter(name =>
    !isExcluded(name) &&
    getMinimumVersion(findDependencyDeclaration(pkg, name, dependencyTypes)?.version) !== undefined
  ))
  const shouldAlign = compileBooleanPackageRules(rules, rule => rule.alignTypes, shouldAlignByDefault)
  const grouper = compilePackageGroupRules(rules)
  const reservedGroups = new Set(grouper.map(({ groupName }) => groupName))
  const runtimeByTypes = new Map<string, string | undefined>()

  for (const runtime of applicable) {
    // @types/node follows the project's Node.js version, even when the npm package node is installed.
    if (runtime === 'node' || runtime.startsWith('@types/')) {
      continue
    }
    const typeName = runtime.startsWith('@') ? runtime.slice(1).replace('/', '__') : runtime
    const types = `@types/${typeName}`
    if (!applicable.has(types)) {
      continue
    }

    // Multiple runtime names can map to the same @types package. Leave ambiguous pairs unaligned.
    runtimeByTypes.set(types, runtimeByTypes.has(types) ? undefined : runtime)
  }

  const aligned: TypePackagePair[] = []
  for (const [types, runtime] of runtimeByTypes) {
    if (runtime === undefined || !shouldAlign(runtime, types)) {
      continue
    }
    const runtimeGroup = grouper.findLast(({ matchesName }) => matchesName(runtime))?.groupName
    const typeGroup = grouper.findLast(({ matchesName }) => matchesName(types))?.groupName
    if (runtimeGroup !== typeGroup) {
      logger.info(`Checking ${runtime} and ${types} independently because their groupName settings differ.`)
      continue
    }
    const groupName = runtimeGroup ?? inferGroupName(runtime, reservedGroups)
    aligned.push({ runtime, types, groupName })
  }
  return aligned
}
