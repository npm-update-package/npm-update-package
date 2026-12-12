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
    throw new Error('Failed to parse command-line options.')
  }

  return options
}
