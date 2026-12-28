import { Command } from 'commander'
import process from 'node:process'
import { createRequirePackageJSON } from '../util/createRequirePackageJSON.js'
import type { CLIOption } from './CLIOption.js'
import {
  isOptions,
  validateIgnoreDeps,
  type Options
} from './Options.js'
import { validatePackageRules } from './validatePackageRules.js'
import { readConfig } from './readConfig.js'
import { toCommanderOption } from './toCommanderOption.js'

const pkg = createRequirePackageJSON(import.meta.url)('../../package.json')

/**
 * Combines CLI defaults, file configuration, and explicit CLI arguments.
 * @remarks Explicit CLI options normally override file configuration. CLI package rules are appended after file rules.
 * @param cliOptions - The supported CLI option definitions.
 * @param argv - The command-line argument vector.
 * @param cwd - The directory from which to read the configuration file.
 * @returns The validated options for the update run.
 */
export const createOptions = async (
  cliOptions: CLIOption[],
  argv = process.argv,
  cwd = process.cwd()
): Promise<Options> => {
  const program = new Command().version(pkg.version)
  program.configureOutput({
    // Commander includes the entire argument in unknown option errors, even for --flag=secret.
    outputError: (message, write) => {
      const separator = message.indexOf('=')
      if (separator !== -1 && message.startsWith("error: unknown option '")) {
        write(`${message.slice(0, separator)}'\n`)
        return
      }
      write(message)
    }
  })
  cliOptions
    .map(option => toCommanderOption(option))
    .forEach(option => program.addOption(option))
  program.parse(argv)
  const cliValues = program.opts<Record<string, unknown>>()
  // Commander returns true for an optional variadic flag supplied without values.
  if (cliValues['labels'] === true) cliValues['labels'] = []
  const { githubToken } = cliValues
  if (typeof githubToken !== 'string') {
    throw new TypeError('Failed to parse command-line options. The --github-token option is required.')
  }

  const config = await readConfig(cwd)
  const explicitOptions = Object.fromEntries(
    Object.entries(cliValues).filter(([name]) => program.getOptionValueSource(name) === 'cli')
  )
  const options = { ...cliValues, ...config, ...explicitOptions }
  if (Object.hasOwn(explicitOptions, 'packageRules')) {
    const cliRules = validatePackageRules(explicitOptions['packageRules'])
    options.packageRules = [...(config.packageRules ?? []), ...cliRules]
  }

  if (!isOptions(options)) {
    validateIgnoreDeps(cliValues['ignoreDeps'], '--ignore-deps')
    throw new Error('Failed to parse command-line options.')
  }

  return options
}
