import type { CLIOption } from './CLIOption.js'
import { OptionType } from './OptionType.js'

const argumentNames: Record<OptionType, string> = {
  [OptionType.Boolean]: 'boolean',
  [OptionType.Json]: 'json',
  [OptionType.Number]: 'number',
  [OptionType.String]: 'string',
  [OptionType.StringArray]: 'strings...'
}

/**
 * Formats the argument portion of a Commander option.
 * @remarks A JSON option always requires an argument when present.
 * @param cliOption - The option whose argument is being formatted.
 * @returns The argument name enclosed in angle brackets for required values, or square brackets for optional values.
 */
export const createArgumentString = (cliOption: CLIOption): string => {
  const name = argumentNames[cliOption.type]
  return cliOption.required || cliOption.type === OptionType.Json ? `<${name}>` : `[${name}]`
}
