import { loadConfig } from 'c12'
import { isLeft } from 'fp-ts/lib/Either.js'
import { createJiti } from 'jiti'
import {
  readFile,
  readdir,
  stat
} from 'node:fs/promises'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import {
  configSchema,
  type Config
} from './Options.js'

const CONFIG_NAME = 'npm-update-package.config'
const CONFIG_EXTENSIONS = ['ts', 'mts', 'cts', 'js', 'mjs', 'cjs', 'json', 'jsonc', 'json5', 'yaml', 'yml', 'toml']

const importConfigModule = async (filename: string): Promise<unknown> => {
  if (['.ts', '.mts', '.cts'].includes(path.extname(filename))) {
    const source = await readFile(filename, 'utf8')
    const jiti = createJiti(filename, { moduleCache: false })
    return jiti.evalModule(source, { filename, async: true, forceTranspile: true })
  }

  return import(pathToFileURL(filename).href)
}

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

    const { layers, meta } = await loadConfig<Config>({
      cwd,
      configFile,
      configFileRequired: true,
      rcFile: false,
      extend: false,
      envName: false,
      import: importConfigModule
    })

    if (Object.keys({ ...meta }).length > 0) {
      throw new Error('Unknown option "$meta".')
    }

    // Validate the original file values because c12 may omit nulls from its merged config.
    return validateConfig(layers?.[0]?.config)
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
  if (isLeft(result)) {
    const invalidOptions = new Set(result.left.map(({ context }) => context[1]?.key))
    throw new Error(`Invalid configuration options: ${Array.from(invalidOptions).join(', ')}.`)
  }

  return { ...result.right }
}
