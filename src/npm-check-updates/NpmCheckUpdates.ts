import { existsSync } from 'node:fs'
import {
  run,
  type RunOptions
} from 'npm-check-updates'
import type { OutdatedPackage } from '../core/OutdatedPackage.js'
import { logger } from '../logger/logger.js'
import type { Options } from '../options/Options.js'
import { DependencyType } from '../package-json/DependencyType.js'
import type { PackageMetadata } from '../package-json/PackageMetadata.js'
import { readPackageJson } from '../package-json/readPackageJson.js'
import { PackageManagerName } from '../package-manager/PackageManagerName.js'
import { compareSemVers } from '../semver/compareSemVers.js'
import { SemVer } from '../semver/SemVer.js'
import { createDepOptionValue } from './createDepOptionValue.js'
import { isNpmCheckUpdatesResult } from './NpmCheckUpdatesResult.js'

const dependencyLookupOrder = [
  DependencyType.Dependencies,
  DependencyType.DevDependencies,
  DependencyType.PeerDependencies,
  DependencyType.BundledDependencies,
  DependencyType.OptionalDependencies
]

export class NpmCheckUpdates {
  constructor (private readonly options: Options) {}

  async check (): Promise<OutdatedPackage[]> {
    const { dependencyTypes, ignorePackages } = this.options
    const dep = createDepOptionValue(dependencyTypes)
    logger.trace(`dep=${dep}`)
    return await this.run({
      jsonUpgraded: true,
      dep,
      ...(ignorePackages !== undefined && { reject: ignorePackages })
    })
  }

  async update (outdatedPackage: OutdatedPackage): Promise<OutdatedPackage[]> {
    return await this.run({
      jsonUpgraded: true,
      filter: outdatedPackage.name,
      upgrade: true
    })
  }

  private async run (options: RunOptions): Promise<OutdatedPackage[]> {
    // Read package.json before running npm-check-updates
    const pkg = await readPackageJson('./package.json')
    logger.trace(`pkg=${JSON.stringify(pkg)}`)

    const declaredManager = 'packageManager' in pkg ? pkg.packageManager : undefined
    // npm can rewrite yarn.lock even when package-lock.json exists.
    if (existsSync('yarn.lock') || (typeof declaredManager === 'string' && /^yarn(?:@|$)/.test(declaredManager))) {
      throw new Error('Yarn projects are no longer supported. Migrate to npm and remove any yarn.lock file.')
    }

    // Run npm-check-updates
    const result = await run({ ...options, packageManager: PackageManagerName.Npm })
    logger.trace(`result=${JSON.stringify(result)}`)

    if (!isNpmCheckUpdatesResult(result)) {
      throw new Error(`npm-check-updates has outputted unexpected result. result=${JSON.stringify(result)}`)
    }

    const resultEntries = Object.entries(result)
    logger.trace(`resultEntries=${JSON.stringify(resultEntries)}`)

    const outdatedPackages: OutdatedPackage[] = resultEntries
      .map(([name, newVersionString]) => {
        const dependency = this.extractDependency(pkg, name)
        logger.trace(`currentVersionString=${String(dependency?.version)}`)

        if (dependency === undefined) {
          return undefined
        }

        const { version: currentVersionString, type: dependencyType } = dependency
        logger.trace(`dependencyType=${String(dependencyType)}`)

        const currentVersion = SemVer.of(currentVersionString)
        const newVersion = SemVer.of(newVersionString)
        const level = compareSemVers(currentVersion, newVersion)
        logger.trace(`level=${String(level)}`)

        if (level === undefined) {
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
      })
      .filter(outdatedPackage => outdatedPackage !== undefined)
    logger.trace(`outdatedPackages=${JSON.stringify(outdatedPackages)}`)

    if (resultEntries.length !== outdatedPackages.length) {
      throw new Error(`Failed to running npm-check-updates. result=${JSON.stringify(result)}`)
    }

    return outdatedPackages
  }

  private extractDependency (pkg: PackageMetadata, packageName: string): { version: string; type: DependencyType } | undefined {
    for (const type of dependencyLookupOrder) {
      const version = pkg[type]?.[packageName]

      if (version !== undefined) {
        return { version, type }
      }
    }

    return undefined
  }
}
