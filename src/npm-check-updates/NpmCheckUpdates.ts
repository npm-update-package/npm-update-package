import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import {
  run,
  type RunOptions
} from 'npm-check-updates'
import { diff, gt, minVersion, validRange } from 'semver'
import type { OutdatedPackage } from '../core/OutdatedPackage.js'
import { canReadWrite } from '../file/canReadWrite.js'
import { logger } from '../logger/logger.js'
import type { Options } from '../options/Options.js'
import { DependencyType } from '../package-json/DependencyType.js'
import type { PackageMetadata } from '../package-json/PackageMetadata.js'
import { readPackageJson } from '../package-json/readPackageJson.js'
import { SemVer } from '../semver/SemVer.js'
import { isSemVerLevel } from '../semver/SemVerLevel.js'
import { Terminal } from '../terminal/Terminal.js'
import { createDepOptionValue } from './createDepOptionValue.js'
import { isNpmCheckUpdatesResult } from './NpmCheckUpdatesResult.js'
import { resolveAllowedVersions } from './resolveAllowedVersions.js'

const defaultLookupTypes = [
  DependencyType.Dependencies,
  DependencyType.DevDependencies,
  DependencyType.OptionalDependencies
]

const getMinimumVersion = (range: string | undefined): NonNullable<ReturnType<typeof minVersion>> | undefined => {
  return range === undefined || validRange(range) === null ? undefined : (minVersion(range) ?? undefined)
}

export class NpmCheckUpdates {
  private readonly options: Options
  private readonly terminal: Terminal
  private readonly allowedVersions = new Map<string, string[]>()

  constructor (options: Options, terminal = new Terminal()) {
    this.options = options
    this.terminal = terminal

    const packageRules = options.packageRules ?? []
    for (const rule of packageRules) {
      for (const name of rule.matchPackageNames) {
        const ranges = this.allowedVersions.get(name) ?? []
        ranges.push(rule.allowedVersions)
        this.allowedVersions.set(name, ranges)
      }
    }
  }

  hasVersionConstraint (name: string): boolean {
    return this.allowedVersions.has(name)
  }

  async check (): Promise<OutdatedPackage[]> {
    const pkg = await readPackageJson('./package.json')
    if (!await canReadWrite('package-lock.json')) {
      throw new Error('A readable and writable package-lock.json is required.')
    }

    const { dependencyTypes, ignorePackages } = this.options
    const dep = createDepOptionValue(dependencyTypes)
    logger.trace(`dep=${dep}`)
    const checkOptions: RunOptions = {
      jsonUpgraded: true,
      dep,
      ...(ignorePackages !== undefined && { reject: ignorePackages })
    }
    if (this.allowedVersions.size === 0) {
      return await this.run(pkg, checkOptions)
    }

    const constrainedPackages = []
    for (const [name, ranges] of this.allowedVersions) {
      if (ignorePackages?.includes(name) === true) {
        continue
      }
      const dependency = this.extractDependency(pkg, name)
      const currentVersion = getMinimumVersion(dependency?.version)
      if (currentVersion !== undefined) {
        constrainedPackages.push({ name, currentVersion: currentVersion.version, ranges })
      }
    }

    const unconstrained = await this.run(pkg, {
      ...checkOptions,
      filter: name => !this.allowedVersions.has(name)
    })
    if (constrainedPackages.length === 0) {
      return unconstrained
    }

    const versions = await resolveAllowedVersions(this.terminal, constrainedPackages)
    const constrained = await this.runWithVersions(pkg, checkOptions, versions)
    return [...unconstrained, ...constrained]
  }

  async update (outdatedPackage: OutdatedPackage): Promise<OutdatedPackage[]> {
    const { dependencyTypes } = this.options
    const pkg = await readPackageJson('./package.json')
    const updateOptions: RunOptions = {
      jsonUpgraded: true,
      dep: createDepOptionValue(dependencyTypes),
      filter: outdatedPackage.name,
      upgrade: true
    }
    if (this.hasVersionConstraint(outdatedPackage.name)) {
      return await this.runWithVersions(pkg, updateOptions, {
        [outdatedPackage.name]: outdatedPackage.newVersion.version
      })
    }
    return await this.run(pkg, updateOptions)
  }

  private async runWithVersions (
    pkg: PackageMetadata,
    options: RunOptions,
    versions: Record<string, string>
  ): Promise<OutdatedPackage[]> {
    const names = new Set(Object.entries(versions)
      .filter(([name, version]) => this.canUseVersion(pkg, name, version))
      .map(([name]) => name))
    if (names.size === 0) {
      return []
    }

    // Let npm-check-updates apply the selected versions using its usual range and manifest handling.
    const directory = await mkdtemp(path.join(tmpdir(), 'npm-update-package-registry-'))
    try {
      const registry = path.join(directory, 'versions.json')
      await writeFile(registry, JSON.stringify(versions))
      return await this.run(pkg, {
        ...options,
        filter: name => names.has(name),
        registry,
        registryType: 'json'
      })
    } finally {
      await rm(directory, { force: true, recursive: true })
    }
  }

  private async run (pkg: PackageMetadata, options: RunOptions): Promise<OutdatedPackage[]> {
    logger.trace(`pkg=${JSON.stringify(pkg)}`)

    // Preserve the previous default of excluding deprecated releases.
    const result = await run({ ...options, deprecated: false })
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
      })
      .filter(outdatedPackage => outdatedPackage !== undefined)
    logger.trace(`outdatedPackages=${JSON.stringify(outdatedPackages)}`)

    if (resultEntries.length !== outdatedPackages.length) {
      throw new Error(`Failed to running npm-check-updates. result=${JSON.stringify(result)}`)
    }

    return outdatedPackages
  }

  private get selectedDependencyTypes (): DependencyType[] {
    const { dependencyTypes } = this.options
    return dependencyTypes.length === 0 ? defaultLookupTypes : dependencyTypes
  }

  private canUseVersion (pkg: PackageMetadata, name: string, version: string): boolean {
    return this.selectedDependencyTypes.every(type => {
      const minimum = getMinimumVersion(pkg[type]?.[name])
      return minimum === undefined || !gt(minimum, version)
    })
  }

  private extractDependency (pkg: PackageMetadata, packageName: string): { version: string; type: DependencyType } | undefined {
    let dependency: { version: string; type: DependencyType } | undefined
    let lowestVersion: NonNullable<ReturnType<typeof minVersion>> | undefined
    // npm-check-updates uses the lowest range minimum and the last selected section on ties.
    for (const type of this.selectedDependencyTypes) {
      const version = pkg[type]?.[packageName]

      if (version === undefined) {
        continue
      }

      const minimum = getMinimumVersion(version)
      if (minimum !== undefined && lowestVersion !== undefined && gt(minimum, lowestVersion)) {
        continue
      }

      dependency = { version, type }
      lowestVersion = minimum
    }

    return dependency
  }
}
