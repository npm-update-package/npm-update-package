import {
  run,
  type RunOptions
} from 'npm-check-updates'
import { coerce } from 'semver'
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

  private async run (pkg: PackageMetadata, options: RunOptions): Promise<OutdatedPackage[]> {
    logger.trace(`pkg=${JSON.stringify(pkg)}`)

    // Preserve the previous default of excluding deprecated releases.
    const result = await run({ ...options, deprecated: false })
    logger.trace(`result=${JSON.stringify(result)}`)

    if (!isNpmCheckUpdatesResult(result)) {
      throw new Error(`npm-check-updates has outputted unexpected result. result=${JSON.stringify(result)}`)
    }

    const resultEntries = Object.entries(result).filter(([, version]) =>
      this.options.outdatedPrStrategy !== OutdatedPullRequestStrategy.Update ||
      (coerce(version, { includePrerelease: true })?.prerelease.length ?? 0) === 0
    )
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
