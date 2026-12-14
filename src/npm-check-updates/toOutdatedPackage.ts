import { diff } from 'semver'
import type { OutdatedPackage } from '../core/OutdatedPackage.js'
import { logger } from '../logger/logger.js'
import type { DependencyType } from '../package-json/DependencyType.js'
import type { PackageMetadata } from '../package-json/PackageMetadata.js'
import { parseSemVer } from '../semver/parseSemVer.js'
import { isSemVerLevel } from '../semver/SemVerLevel.js'
import { findDependencyDeclaration } from './findDependencyDeclaration.js'

/**
 * Converts one npm-check-updates result into an update candidate with its dependency section and SemVer level.
 * @param pkg - The project manifest before the update.
 * @param dependencyTypes - The dependency sections to inspect, in lookup order.
 * @param name - The dependency name from the manifest.
 * @param newVersionString - The target declaration reported by npm-check-updates.
 * @returns The candidate, or `undefined` if the declaration is absent or the change has no supported SemVer level.
 */
export const toOutdatedPackage = (
  pkg: PackageMetadata,
  dependencyTypes: readonly DependencyType[],
  name: string,
  newVersionString: string
): OutdatedPackage | undefined => {
  const dependency = findDependencyDeclaration(pkg, name, dependencyTypes)
  logger.trace(`currentVersionString=${String(dependency?.version)}`)

  if (dependency === undefined) {
    return undefined
  }

  const { version: currentVersionString, type: dependencyType } = dependency
  logger.trace(`dependencyType=${String(dependencyType)}`)

  const currentVersion = parseSemVer(currentVersionString)
  const newVersion = parseSemVer(newVersionString)
  const level = diff(currentVersion.version, newVersion.version) ?? undefined
  logger.trace(`level=${String(level)}`)

  if (!isSemVerLevel(level)) {
    return undefined
  }

  const outdatedPackage: OutdatedPackage = {
    name,
    currentVersion,
    newVersion,
    level,
    dependencyType
  }
  logger.trace(`outdatedPackage=${JSON.stringify(outdatedPackage)}`)
  return outdatedPackage
}
