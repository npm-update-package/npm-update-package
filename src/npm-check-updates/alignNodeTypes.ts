import { readFile } from 'node:fs/promises'
import { valid } from 'semver'
import { logger } from '../logger/logger.js'
import { compilePackageNamePatterns } from '../options/compilePackageNamePatterns.js'
import type { Options } from '../options/Options.js'
import type { PackageMetadata } from '../package-json/PackageMetadata.js'
import { readPackageJson } from '../package-json/readPackageJson.js'
import { compileIgnoredPackagePattern } from './compileIgnoredPackagePattern.js'
import { getSelectedDependencyTypes } from './getSelectedDependencyTypes.js'

const name = '@types/node'

const readNodeVersion = async (pkg: PackageMetadata): Promise<unknown> => {
  for (const file of ['.nvmrc', '.node-version']) {
    try {
      const value = await readFile(file, 'utf8')
      return value.trim()
    } catch (error) {
      if (!(error instanceof Error && 'code' in error && error.code === 'ENOENT')) {
        throw error
      }
    }
  }

  return 'volta' in pkg && typeof pkg.volta === 'object' && pkg.volta !== null && 'node' in pkg.volta ? pkg.volta.node : undefined
}

const getAllowedVersions = (version: unknown): string | undefined => {
  if (typeof version !== 'string' || !/^v?\d+(?:\.\d+){0,2}$/.test(version)) {
    return undefined
  }
  const [major, minor, patch = '0'] = version.replace(/^v/, '').split('.', 3)
  if (valid(`${major}.${minor ?? '0'}.${patch}`) === null) {
    return undefined
  }
  return minor === undefined ? `^${major}.0.0` : `~${major}.${minor}.0`
}

/**
 * Adds a project-specific version constraint for both update detection and application.
 * @param options - The configured update options.
 * @returns Options with an inferred rule, or an exclusion for an unsupported Node.js version.
 */
export const alignNodeTypes = async (options: Options): Promise<Options> => {
  const rules = options.packageRules ?? []
  if (rules.some(rule => rule.allowedVersions !== undefined && compilePackageNamePatterns(rule.matchPackageNames)(name)) ||
      options.ignorePackages?.some(pattern => compileIgnoredPackagePattern(pattern)(name)) === true) {
    return options
  }

  const pkg = await readPackageJson('./package.json')
  if (getSelectedDependencyTypes(options.dependencyTypes).every(type => pkg[type]?.[name] === undefined)) {
    return options
  }

  const version = await readNodeVersion(pkg)
  if (version === undefined) {
    return options
  }
  const allowedVersions = getAllowedVersions(version)
  if (allowedVersions === undefined) {
    logger.warn('Unsupported Node.js version in .nvmrc, .node-version or volta.node. Skipping @types/node.')
    return { ...options, ignorePackages: [...(options.ignorePackages ?? []), name] }
  }
  return { ...options, packageRules: [...rules, { matchPackageNames: [name], allowedVersions }] }
}
