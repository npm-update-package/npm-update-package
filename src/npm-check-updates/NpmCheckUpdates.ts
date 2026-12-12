import {
  run,
  type RunOptions
} from 'npm-check-updates'
import type { OutdatedPackage } from '../core/OutdatedPackage.js'
import { canReadWrite } from '../file/canReadWrite.js'
import { logger } from '../logger/logger.js'
import type { Options } from '../options/Options.js'
import type { PackageMetadata } from '../package-json/PackageMetadata.js'
import { readPackageJson } from '../package-json/readPackageJson.js'
import { Terminal } from '../terminal/Terminal.js'
import { createDepOptionValue } from './createDepOptionValue.js'
import { canApplyVersion, getSelectedDependencyTypes } from './dependencyDeclarations.js'
import { isNpmCheckUpdatesResult } from './NpmCheckUpdatesResult.js'
import {
  collectConstrainedPackages,
  compilePackageVersionRules,
  findPackageVersionRule,
  type PackageVersionRule
} from './packageVersionConstraints.js'
import { resolveAllowedVersions } from './resolveAllowedVersions.js'
import { toOutdatedPackages } from './toOutdatedPackages.js'
import { withVersionRegistry } from './withVersionRegistry.js'

export class NpmCheckUpdates {
  private readonly options: Options
  private readonly terminal: Terminal
  private readonly packageVersionRules: PackageVersionRule[]

  constructor (options: Options, terminal = new Terminal()) {
    this.options = options
    this.terminal = terminal
    this.packageVersionRules = compilePackageVersionRules(options.packageRules ?? [])
  }

  hasVersionConstraint (name: string): boolean {
    return findPackageVersionRule(this.packageVersionRules, name) !== undefined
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
    return this.packageVersionRules.length === 0
      ? await this.run(pkg, checkOptions)
      : await this.checkWithVersionConstraints(pkg, checkOptions)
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

  private async checkWithVersionConstraints (pkg: PackageMetadata, checkOptions: RunOptions): Promise<OutdatedPackage[]> {
    const { dependencyTypes, ignorePackages } = this.options
    const constrainedPackages = collectConstrainedPackages(
      pkg,
      getSelectedDependencyTypes(dependencyTypes),
      this.packageVersionRules,
      ignorePackages
    )

    const unconstrained = await this.run(pkg, {
      ...checkOptions,
      filter: name => !this.hasVersionConstraint(name)
    })
    if (constrainedPackages.length === 0) {
      return unconstrained
    }

    const versions = await resolveAllowedVersions(this.terminal, constrainedPackages)
    const constrained = await this.runWithVersions(pkg, checkOptions, versions)
    return [...unconstrained, ...constrained]
  }

  private async runWithVersions (
    pkg: PackageMetadata,
    options: RunOptions,
    versions: Record<string, string>
  ): Promise<OutdatedPackage[]> {
    const dependencyTypes = getSelectedDependencyTypes(this.options.dependencyTypes)
    const names = new Set(Object.entries(versions)
      .filter(([name, version]) => canApplyVersion(pkg, name, version, dependencyTypes))
      .map(([name]) => name))
    if (names.size === 0) {
      return []
    }

    return await withVersionRegistry(versions, async registry => await this.run(pkg, {
      ...options,
      filter: name => names.has(name),
      registry,
      registryType: 'json'
    }))
  }

  private async run (pkg: PackageMetadata, options: RunOptions): Promise<OutdatedPackage[]> {
    logger.trace(`pkg=${JSON.stringify(pkg)}`)

    // Preserve the previous default of excluding deprecated releases.
    const result = await run({ ...options, deprecated: false })
    logger.trace(`result=${JSON.stringify(result)}`)

    if (!isNpmCheckUpdatesResult(result)) {
      throw new Error(`npm-check-updates has outputted unexpected result. result=${JSON.stringify(result)}`)
    }

    const dependencyTypes = getSelectedDependencyTypes(this.options.dependencyTypes)
    return toOutdatedPackages(pkg, dependencyTypes, result)
  }
}
