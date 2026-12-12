import type { CLIOption } from './CLIOption.js'
import { OptionType } from './OptionType.js'

const argumentNames: Record<OptionType, string> = {
  [OptionType.Boolean]: 'boolean',
  [OptionType.Json]: 'json',
  [OptionType.Number]: 'number',
  [OptionType.String]: 'string',
  [OptionType.StringArray]: 'strings...'
}

export const createArgumentString = (cliOption: CLIOption): string => {
  const name = argumentNames[cliOption.type]
  return cliOption.required || cliOption.type === OptionType.Json ? `<${name}>` : `[${name}]`
}
