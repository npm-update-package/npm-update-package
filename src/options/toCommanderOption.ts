import { InvalidArgumentError, Option } from 'commander'
import type { CLIOption } from './CLIOption.js'
import { OptionType } from './OptionType.js'
import { parseBooleanOption } from './parseBooleanOption.js'
import { parseNumberOption } from './parseNumberOption.js'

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
    option.argParser((argument) => {
      try {
        const value: unknown = JSON.parse(argument)
        return value
      } catch {
        throw new InvalidArgumentError('Expected valid JSON.')
      }
    })
  }

  return option
}

const createArgumentString = (cliOption: CLIOption): string => {
  const name = createArgumentNameString(cliOption.type)
  return cliOption.required || cliOption.type === OptionType.Json ? `<${name}>` : `[${name}]`
}

const createArgumentNameString = (optionType: OptionType): string => {
  switch (optionType) {
    case OptionType.Boolean:
      return 'boolean'
    case OptionType.Json:
      return 'json'
    case OptionType.Number:
      return 'number'
    case OptionType.String:
      return 'string'
    case OptionType.StringArray:
      return 'strings...'
  }
}
