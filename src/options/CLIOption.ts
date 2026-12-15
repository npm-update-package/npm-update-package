import type { JsonValue } from './JsonValue.js'
import type { OptionType } from './OptionType.js'

interface OptionBase {
  name: string
  description: string
  choices?: string[]
}

interface RequiredOption extends OptionBase {
  required: true
  type: OptionType
}

interface OptionalBooleanOption extends OptionBase {
  required: false
  type: typeof OptionType.Boolean
  default?: boolean
}

interface OptionalNumberOption extends OptionBase {
  required: false
  type: typeof OptionType.Number
  default?: number
}

interface OptionalStringOption extends OptionBase {
  required: false
  type: typeof OptionType.String
  default?: string
}

interface OptionalStringArrayOption extends OptionBase {
  required: false
  type: typeof OptionType.StringArray
  default?: string[]
}

interface OptionalJsonOption extends OptionBase {
  required: false
  type: typeof OptionType.Json
  /** The JSON value to use when the option is omitted. */
  default?: JsonValue
}

type OptionalOption = OptionalBooleanOption | OptionalNumberOption | OptionalStringOption | OptionalStringArrayOption | OptionalJsonOption

export type CLIOption = RequiredOption | OptionalOption
