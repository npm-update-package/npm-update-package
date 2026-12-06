import {
  readFile,
  readdir,
  stat
} from 'node:fs/promises'
import path from 'node:path'
import {
  configSchema,
  type Config
} from './Options.js'

const CONFIG_NAME = 'npm-update-package.config'
const CONFIG_EXTENSIONS = ['ts', 'mts', 'cts', 'js', 'mjs', 'cjs', 'json', 'jsonc', 'json5', 'yaml', 'yml', 'toml']

export const readConfig = async (cwd: string): Promise<Config> => {
  const entries = await readdir(cwd)
  const files = CONFIG_EXTENSIONS.map(extension => `${CONFIG_NAME}.${extension}`).filter(name => entries.includes(name))
  const [file] = files
  if (file === undefined) {
    return {}
  }
  if (files.length > 1) {
    throw new Error(`Multiple configuration files found: ${files.join(', ')}. Keep only one.`)
  }

  const configFile = path.resolve(cwd, file)
  try {
    const entry = await stat(configFile)
    if (!entry.isFile()) {
      throw new Error('Expected a file.')
    }

    if (file.endsWith('.json')) {
      const contents = await readFile(configFile, 'utf8')
      return validateConfig(JSON.parse(contents))
    }
    if (file.endsWith('.jsonc')) {
      // c12 3.3.2's bundled JSONC parser can return a partial object for invalid input.
      const { parseJSONC } = await import('confbox/jsonc')
      const contents = await readFile(configFile, 'utf8')
      return validateConfig(parseJSONC(contents, { allowTrailingComma: true }))
    }

    const { loadConfig } = await import('c12')
    const { config, meta } = await loadConfig<Config>({
      cwd,
      configFile,
      configFileRequired: true,
      rcFile: false,
      extend: false,
      envName: false,
      // Keep invalid values such as null properties for validation instead of merging defaults.
      merger: (_overrides, settings) => settings ?? {}
    })

    if (Object.keys(meta ?? {}).length > 0) {
      throw new Error('Unknown option "$meta".')
    }

    return validateConfig(config)
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error.'
    throw new Error(`Failed to load configuration from ${configFile}. ${message}`, { cause: error })
  }
}

const validateConfig = (config: unknown): Config => {
  if (config === null || typeof config !== 'object' || Array.isArray(config)) {
    throw new Error('Expected a configuration object.')
  }

  const unknownOptions = Object.keys(config).filter(key => !Object.hasOwn(configSchema.props, key))
  if (unknownOptions.length > 0) {
    throw new Error(`Unknown configuration options: ${unknownOptions.join(', ')}.`)
  }

  const result = configSchema.decode(config)
  if (result._tag === 'Left') {
    const invalidOptions = new Set(result.left.map(({ context }) => context[1]?.key))
    throw new Error(`Invalid configuration options: ${Array.from(invalidOptions).join(', ')}.`)
  }

  return result.right
}
