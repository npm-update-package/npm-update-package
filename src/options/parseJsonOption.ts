import { InvalidArgumentError } from 'commander'

export const parseJsonOption = (argument: string): unknown => {
  try {
    const value: unknown = JSON.parse(argument)
    return value
  } catch {
    throw new InvalidArgumentError('Expected valid JSON.')
  }
}
