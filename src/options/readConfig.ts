import {
  loadConfig,
  SUPPORTED_EXTENSIONS
} from 'c12'
import { parseJSONC } from 'confbox/jsonc'
import { createJiti } from 'jiti'
import {
  readFile,
  readdir,
  realpath,
  stat
} from 'node:fs/promises'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import type { Config } from './Options.js'
import { validateConfig } from './validateConfig.js'

const CONFIG_NAME = 'npm-update-package.config'
const TYPESCRIPT_EXTENSIONS = new Set(['.ts', '.mts', '.cts'])

const importConfigModule = async (filename: string): Promise<unknown> => {
  if (TYPESCRIPT_EXTENSIONS.has(path.extname(filename))) {
    const source = await readFile(filename, 'utf8')
    const jiti = createJiti(filename, { moduleCache: false })
    return jiti.evalModule(source, { filename, async: true, forceTranspile: true })
  }

  return import(pathToFileURL(filename).href)
}

export const readConfig = async (cwd: string): Promise<Config> => {
  const entries = await readdir(cwd)
  const files = SUPPORTED_EXTENSIONS.map(extension => `${CONFIG_NAME}${extension}`).filter(name => entries.includes(name))
  const [file] = files
  if (file === undefined) {
    return {}
  }
  if (files.length > 1) {
    throw new Error(`Multiple configuration files found: ${files.join(', ')}. Keep only one.`)
  }

  const configFile = path.resolve(cwd, file)
  try {
    const filename = await realpath(configFile)
    const entry = await stat(filename)
    if (!entry.isFile()) {
      throw new Error('Expected a file.')
    }

    if (path.extname(filename) === '.jsonc') {
      // c12 always enables trailing commas in its JSONC loader.
      return validateConfig(parseJSONC(await readFile(filename, 'utf8'), { allowTrailingComma: false }))
    }

    const { layers } = await loadConfig<Config>({
      cwd,
      configFile: filename,
      configFileRequired: true,
      rcFile: false,
      extend: false,
      envName: false,
      import: importConfigModule
    })

    // The unmerged layer retains invalid values such as null for validation.
    return validateConfig(layers?.[0]?.config)
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error.'
    throw new Error(`Failed to load configuration from ${configFile}. ${message}`, { cause: error })
  }
}
