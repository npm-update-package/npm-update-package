import { isLeft } from 'fp-ts/lib/Either.js'
import {
  configSchema,
  validateIgnoreDeps,
  type Config
} from './Options.js'
import { validatePackageRules } from './validatePackageRules.js'

/**
 * Validates a loaded configuration and reports invalid options and package rules.
 * @param config - The raw value loaded from the configuration file.
 * @returns The validated configuration with undefined settings omitted.
 * @throws The value is not a configuration object or contains unknown or invalid settings.
 */
export const validateConfig = (config: unknown): Config => {
  if (config === null || typeof config !== 'object' || Array.isArray(config)) {
    throw new Error('Expected a configuration object.')
  }

  const unknownOptions = Object.keys(config).filter(key => !Object.hasOwn(configSchema.props, key))
  if (unknownOptions.length > 0) {
    throw new Error(`Unknown configuration options: ${unknownOptions.join(', ')}.`)
  }

  const normalized = 'packageRules' in config && config.packageRules !== undefined
    ? { ...config, packageRules: validatePackageRules(config.packageRules) }
    : config
  const result = configSchema.decode(normalized)
  if (isLeft(result)) {
    if ('ignoreDeps' in config) validateIgnoreDeps(config.ignoreDeps, 'ignoreDeps')
    const invalidOptions = new Set(result.left.map(({ context }) => context[1]?.key))
    throw new Error(`Invalid configuration options: ${Array.from(invalidOptions).join(', ')}.`)
  }

  return Object.fromEntries(
    Object.entries(result.right).filter(([, value]) => value !== undefined)
  )
}
