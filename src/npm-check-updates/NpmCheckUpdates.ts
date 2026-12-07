import {
  run,
  type RunOptions
} from 'npm-check-updates'
import type { OutdatedPackage } from '../core/OutdatedPackage.js'
import { canReadWrite } from '../file/canReadWrite.js'
import { logger } from '../logger/logger.js'
import type { Options } from '../options/Options.js'
import { OutdatedPullRequestStrategy } from '../outdated-package-processor/OutdatedPullRequestStrategy.js'
import { DependencyType } from '../package-json/DependencyType.js'
import type { PackageMetadata } from '../package-json/PackageMetadata.js'
import { readPackageJson } from '../package-json/readPackageJson.js'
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

  /**
   * Finds candidate updates for the configured dependency types.
   * @returns The dependency updates selected by npm-check-updates.
   */
  async check (): Promise<OutdatedPackage[]> {
    const pkg = await readPackageJson('./package.json')
    if (!await canReadWrite('package-lock.json')) {
      throw new Error('A readable and writable package-lock.json is required.')
    }

    const { dependencyTypes, ignorePackages } = this.options
    const dep = createDepOptionValue(dependencyTypes)
    logger.trace(`dep=${dep}`)
    return await this.run(pkg, {
      jsonUpgraded: true,
      dep,
      ...(ignorePackages !== undefined && { reject: ignorePackages })
    })
  }

  /**
   * Runs npm-check-updates in write mode with a filter for the selected dependency.
   * @param outdatedPackage - The dependency to update in the manifest.
   * @returns The updates reported by npm-check-updates.
   */
  async update (outdatedPackage: OutdatedPackage): Promise<OutdatedPackage[]> {
    const { dependencyTypes } = this.options
    const pkg = await readPackageJson('./package.json')
    return await this.run(pkg, {
      jsonUpgraded: true,
      dep: createDepOptionValue(dependencyTypes),
      filter: outdatedPackage.name,
      upgrade: true
    })
  }

  /**
   * Applies the strategy's release filters and converts npm-check-updates output to dependency updates.
   * @param pkg - The manifest before npm-check-updates runs.
   * @param options - The options for the check or manifest update.
   * @returns The reported upgrades with their original dependency types.
   */
  private async run (pkg: PackageMetadata, options: RunOptions): Promise<OutdatedPackage[]> {
    logger.trace(`pkg=${JSON.stringify(pkg)}`)

    const isUpdateStrategy = this.options.outdatedPrStrategy === OutdatedPullRequestStrategy.Update
    const runOptions: RunOptions = { ...options, deprecated: false }
    if (isUpdateStrategy) {
      // Use stable releases for series branches, even if the manifest specifies a prerelease.
      runOptions.pre = false
    }
    const result = await run(runOptions)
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

        const currentVersion = SemVer.of(currentVersionString, isUpdateStrategy)
        const newVersion = SemVer.of(newVersionString, isUpdateStrategy)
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
