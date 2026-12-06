import { loadConfig } from 'c12'
import {
  parseJSON5,
  parseJSONC,
  parseTOML,
  parseYAML
} from 'confbox'
import { isLeft } from 'fp-ts/lib/Either.js'
import { createJiti } from 'jiti'
import {
  readFile,
  readdir,
  realpath,
  stat
} from 'node:fs/promises'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import {
  configSchema,
  type Config
} from './Options.js'

const CONFIG_NAME = 'npm-update-package.config'
const TYPESCRIPT_EXTENSIONS = new Set(['.ts', '.mts', '.cts'])
const dataParsers = new Map<string, (source: string) => unknown>([
  ['.json', JSON.parse],
  ['.jsonc', source => parseJSONC(source, { allowTrailingComma: true })],
  ['.json5', parseJSON5],
  ['.yaml', parseYAML],
  ['.yml', parseYAML],
  ['.toml', parseTOML]
])
const CONFIG_EXTENSIONS = [...TYPESCRIPT_EXTENSIONS, '.js', '.mjs', '.cjs', ...dataParsers.keys()]

const importConfigModule = async (filename: string): Promise<unknown> => {
  if (TYPESCRIPT_EXTENSIONS.has(path.extname(filename))) {
    const source = await readFile(filename, 'utf8')
    const jiti = createJiti(filename, { moduleCache: false })
    return jiti.evalModule(source, { filename, async: true, forceTranspile: true })
  }

  return import(pathToFileURL(filename).href)
}

// Validate exports before c12 can consume reserved keys such as $meta.
const resolveConfigModule = (module: unknown): Config | ((context: unknown) => Promise<Config>) => {
  const exported = module !== null && (typeof module === 'object' || typeof module === 'function') && 'default' in module
    ? module.default
    : module

  if (typeof exported === 'function') {
    const createConfig = exported as (context: unknown) => unknown
    return async context => validateConfig(await createConfig(context))
  }

  return validateConfig(exported)
}

export const readConfig = async (cwd: string): Promise<Config> => {
  const entries = await readdir(cwd)
  const files = CONFIG_EXTENSIONS.map(extension => `${CONFIG_NAME}${extension}`).filter(name => entries.includes(name))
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

    const filename = await realpath(configFile)
    const parse = dataParsers.get(path.extname(filename))
    if (parse !== undefined) {
      // c12 has no hook before metadata is removed from these formats.
      return validateConfig(parse(await readFile(filename, 'utf8')))
    }

    const { config } = await loadConfig<Config>({
      cwd,
      configFile: filename,
      configFileRequired: true,
      rcFile: false,
      extend: false,
      envName: false,
      import: importConfigModule,
      resolveModule: resolveConfigModule
    })

    return config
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
