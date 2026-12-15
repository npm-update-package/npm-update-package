import { InvalidArgumentError } from 'commander'

/**
 * Parses a JSON argument supplied through Commander.
 * @param argument - The raw argument text.
 * @returns The parsed value before option-specific validation.
 * @throws Commander rejects the argument if the text is invalid JSON.
 */
export const parseJsonOption = (argument: string): unknown => {
  try {
    const value: unknown = JSON.parse(argument)
    return value
  } catch {
    throw new InvalidArgumentError('Expected valid JSON.')
  }
}
