import type { RunOptions } from 'npm-check-updates'
import type { OutdatedPackage } from '../core/OutdatedPackage.js'
import { canReadWrite } from '../file/canReadWrite.js'
import { logger } from '../logger/logger.js'
import type { Options } from '../options/Options.js'
import { readPackageJson } from '../package-json/readPackageJson.js'
import { Terminal } from '../terminal/Terminal.js'
import { checkWithVersionConstraints } from './checkWithVersionConstraints.js'
import { compilePackageVersionRules } from './compilePackageVersionRules.js'
import { createDepOptionValue } from './createDepOptionValue.js'
import { findPackageVersionRule } from './findPackageVersionRule.js'
import { getSelectedDependencyTypes } from './getSelectedDependencyTypes.js'
import type { PackageVersionRule } from './PackageVersionRule.js'
import { runNpmCheckUpdates } from './runNpmCheckUpdates.js'
import { runWithVersions } from './runWithVersions.js'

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
    const selectedTypes = getSelectedDependencyTypes(dependencyTypes)
    return this.packageVersionRules.length === 0
      ? await runNpmCheckUpdates(pkg, selectedTypes, checkOptions)
      : await checkWithVersionConstraints({
        pkg,
        dependencyTypes: selectedTypes,
        ignorePackages,
        options: checkOptions,
        rules: this.packageVersionRules,
        terminal: this.terminal
      })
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
    const selectedTypes = getSelectedDependencyTypes(dependencyTypes)
    if (this.hasVersionConstraint(outdatedPackage.name)) {
      return await runWithVersions(pkg, selectedTypes, updateOptions, {
        [outdatedPackage.name]: outdatedPackage.newVersion.version
      })
    }
    return await runNpmCheckUpdates(pkg, selectedTypes, updateOptions)
  }
}
