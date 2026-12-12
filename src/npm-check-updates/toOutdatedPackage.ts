import { diff } from 'semver'
import type { OutdatedPackage } from '../core/OutdatedPackage.js'
import { logger } from '../logger/logger.js'
import type { DependencyType } from '../package-json/DependencyType.js'
import type { PackageMetadata } from '../package-json/PackageMetadata.js'
import { SemVer } from '../semver/SemVer.js'
import { isSemVerLevel } from '../semver/SemVerLevel.js'
import { findDependencyDeclaration } from './findDependencyDeclaration.js'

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

  const currentVersion = SemVer.of(currentVersionString)
  const newVersion = SemVer.of(newVersionString)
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
