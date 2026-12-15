import type { OptionType } from './OptionType.js'

interface OptionBase {
  name: string
  description: string
  choices?: string[]
  /** Whether the flag itself must be supplied. */
  required: boolean
  /** Whether a supplied flag must be followed by a value. Defaults to false. */
  requiresArgument?: boolean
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
  default?: never
}

type OptionalOption = OptionalBooleanOption | OptionalNumberOption | OptionalStringOption | OptionalStringArrayOption | OptionalJsonOption

export type CLIOption = RequiredOption | OptionalOption
