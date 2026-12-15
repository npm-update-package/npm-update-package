import { InvalidArgumentError } from 'commander'
import type { JsonValue } from './JsonValue.js'

/**
 * Parses a JSON argument supplied through Commander.
 * @param argument - The raw argument text.
 * @returns The parsed value before option-specific validation.
 * @throws Commander rejects the argument if the text is invalid JSON.
 */
export const parseJsonOption = (argument: string): JsonValue => {
  try {
    return JSON.parse(argument) as JsonValue
  } catch {
    throw new InvalidArgumentError('Expected valid JSON.')
  }
}
