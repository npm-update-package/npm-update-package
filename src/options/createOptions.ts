import { Command } from 'commander'
import process from 'node:process'
import { createRequirePackageJSON } from '../util/createRequirePackageJSON.js'
import type { CLIOption } from './CLIOption.js'
import {
  isOptions,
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
  cliOptions
    .map(option => toCommanderOption(option))
    .forEach(option => program.addOption(option))
  program.parse(argv)
  const cliValues = program.opts<Record<string, unknown>>()
  // Commander returns true for an optional variadic flag supplied without values.
  if (cliValues['labels'] === true) cliValues['labels'] = []
  if (cliValues['prBodyNotes'] === true) cliValues['prBodyNotes'] = []
  const { token } = cliValues
  if (typeof token !== 'string') {
    throw new TypeError('Failed to parse command-line options. The --token option is required.')
  }

  const config = await readConfig(cwd)
  const explicitOptions = Object.fromEntries(
    Object.entries(cliValues).filter(([name]) => program.getOptionValueSource(name) === 'cli')
  )
  const options = { ...cliValues, ...config, ...explicitOptions }
  if (typeof options.prBodyNotes === 'string') {
    options.prBodyNotes = [options.prBodyNotes]
  }
  if (Object.hasOwn(explicitOptions, 'packageRules')) {
    const cliRules = validatePackageRules(explicitOptions['packageRules'])
    options.packageRules = [...(config.packageRules ?? []), ...cliRules]
  }

  if (!isOptions(options)) {
    throw new Error('Failed to parse command-line options.')
  }

  return options
}
