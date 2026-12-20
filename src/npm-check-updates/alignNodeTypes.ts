import { logger } from '../logger/logger.js'
import { compileBooleanPackageRules } from '../options/compileBooleanPackageRules.js'
import { compilePackageNamePatterns } from '../options/compilePackageNamePatterns.js'
import type { Options } from '../options/Options.js'
import { readPackageJson } from '../package-json/readPackageJson.js'
import { compileIgnoredPackagePattern } from './compileIgnoredPackagePattern.js'
import { getNodeTypesRange } from './getNodeTypesRange.js'
import { readNodeVersion } from './readNodeVersion.js'

const name = '@types/node'

/**
 * Adds a project-specific version constraint for both update detection and application.
 * @param options - The configured update options.
 * @returns Options with an inferred rule, or an exclusion for an unsupported Node.js version.
 */
export const alignNodeTypes = async (options: Options): Promise<Options> => {
  const rules = options.packageRules ?? []
  const shouldAlign = compileBooleanPackageRules(rules, rule => rule.alignTypes, options.alignTypes)
  if (!shouldAlign(name)) {
    return options
  }

  const versionRule = rules.findLast(rule =>
    rule.allowedVersions !== undefined && compilePackageNamePatterns(rule.matchPackageNames)(name)
  )
  const ignored = options.ignoreDeps?.some(pattern => compileIgnoredPackagePattern(pattern)(name))
  if (ignored === true || typeof versionRule?.allowedVersions === 'string') {
    return options
  }

  const pkg = await readPackageJson('./package.json')
  if (options.dependencyTypes.every(type => pkg[type]?.[name] === undefined)) {
    return options
  }

  const version = await readNodeVersion(pkg, options.nodeVersionSource)
  if (version === undefined) {
    return options
  }
  const allowedVersions = getNodeTypesRange(version, options.nodeVersionSource)
  if (allowedVersions === undefined) {
    logger.warn(`Unsupported Node.js version in ${options.nodeVersionSource}. Skipping @types/node.`)
    return { ...options, ignoreDeps: [...(options.ignoreDeps ?? []), name] }
  }
  return { ...options, packageRules: [...rules, { matchPackageNames: [name], allowedVersions }] }
}
