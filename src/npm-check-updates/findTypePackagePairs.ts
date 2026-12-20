import { compileBooleanPackageRules } from '../options/compileBooleanPackageRules.js'
import { compilePackageGroupRules } from '../options/compilePackageGroupRules.js'
import type { PackageRuleConfig } from '../options/PackageRules.js'
import type { DependencyType } from '../package-json/DependencyType.js'
import type { PackageMetadata } from '../package-json/PackageMetadata.js'
import { compileIgnoredPackagePattern } from './compileIgnoredPackagePattern.js'
import { findDependencyDeclaration } from './findDependencyDeclaration.js'
import { getMinimumVersion } from './getMinimumVersion.js'
import type { TypePackagePair } from './TypePackagePair.js'

/**
 * Finds unambiguous runtime and DefinitelyTyped pairs among selected dependencies.
 * @param pkg - The project manifest.
 * @param dependencyTypes - Dependency sections selected for updates.
 * @param ignoredPackages - Package names or patterns excluded from updates.
 * @param rules - Package rules in configuration order.
 * @param shouldAlignByDefault - The default alignment setting for pairs without an override.
 * @returns Selected pairs with their group names, or an undefined group for conflicting explicit rules.
 */
export const findTypePackagePairs = (
  pkg: PackageMetadata,
  dependencyTypes: readonly DependencyType[],
  ignoredPackages: readonly string[] | undefined,
  rules: readonly PackageRuleConfig[],
  shouldAlignByDefault: boolean
): TypePackagePair[] => {
  const names = new Set(dependencyTypes.flatMap(type => Object.keys(pkg[type] ?? {})))
  const ignored = (ignoredPackages ?? []).map(pattern => compileIgnoredPackagePattern(pattern))
  const applicable = new Set([...names].filter(name =>
    ignored.every(matches => !matches(name)) &&
    getMinimumVersion(findDependencyDeclaration(pkg, name, dependencyTypes)?.version) !== undefined
  ))
  const shouldAlign = compileBooleanPackageRules(rules, rule => rule.alignTypes, shouldAlignByDefault)
  const grouper = compilePackageGroupRules(rules)
  const reservedGroups = new Set(grouper.map(({ groupName }) => groupName))
  const pairs = new Map<string, TypePackagePair[]>()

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

    const runtimeGroup = grouper.findLast(({ matchesName }) => matchesName(runtime))?.groupName
    const typeGroup = grouper.findLast(({ matchesName }) => matchesName(types))?.groupName
    const hasConflictingGroups = runtimeGroup !== undefined && typeGroup !== undefined && runtimeGroup !== typeGroup
    let inferredGroup = runtime
    let suffix = 1
    while (reservedGroups.has(inferredGroup)) {
      inferredGroup = `${runtime} types ${suffix}`
      suffix++
    }
    const groupName = hasConflictingGroups ? undefined : (runtimeGroup ?? typeGroup ?? inferredGroup)
    const candidates = pairs.get(types) ?? []
    candidates.push({ runtime, types, groupName })
    pairs.set(types, candidates)
  }

  return pairs.values()
    .filter(candidates => candidates.length === 1)
    .toArray()
    .flat()
    .filter(({ runtime, types }) => shouldAlign(runtime, types))
}
