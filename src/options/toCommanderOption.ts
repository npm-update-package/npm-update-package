import { Option } from 'commander'
import type { CLIOption } from './CLIOption.js'
import { createArgumentString } from './createArgumentString.js'
import { OptionType } from './OptionType.js'
import { parseBooleanOption } from './parseBooleanOption.js'
import { parseJsonOption } from './parseJsonOption.js'
import { parseNumberOption } from './parseNumberOption.js'

/**
 * Creates a Commander option with the argument syntax, parser, defaults, and choices for the declared type.
 * @param cliOption - The option definition to convert.
 * @returns The configured Commander option.
 */
export const toCommanderOption = (cliOption: CLIOption): Option => {
  const argument = createArgumentString(cliOption)
  const option = new Option(`--${cliOption.name} ${argument}`, cliOption.description)

  if (cliOption.choices !== undefined) {
    option.choices(cliOption.choices)
  }

  if (!cliOption.required && cliOption.default !== undefined) {
    option.default(cliOption.default)
  }

  if (cliOption.type === OptionType.Boolean) {
    option.argParser(parseBooleanOption)
  }

  if (cliOption.type === OptionType.Number) {
    option.argParser(parseNumberOption)
  }

  if (cliOption.type === OptionType.Json) {
    option.argParser(parseJsonOption)
  }

  return option
}
