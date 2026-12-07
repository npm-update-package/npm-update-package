import { isLeft } from 'fp-ts/lib/Either.js'
import {
  configSchema,
  type Config
} from './Options.js'

export const validateConfig = (config: unknown): Config => {
  if (config === null || typeof config !== 'object' || Array.isArray(config)) {
    throw new Error('Expected a configuration object.')
  }

  const options = { ...config }
  Reflect.deleteProperty(options, '$meta')
  const unknownOptions = Object.keys(options).filter(key => !Object.hasOwn(configSchema.props, key))
  if (unknownOptions.length > 0) {
    throw new Error(`Unknown configuration options: ${unknownOptions.join(', ')}.`)
  }

  const result = configSchema.decode(options)
  if (isLeft(result)) {
    const invalidOptions = new Set(result.left.map(({ context }) => context[1]?.key))
    throw new Error(`Invalid configuration options: ${Array.from(invalidOptions).join(', ')}.`)
  }

  return Object.fromEntries(
    Object.entries(result.right).filter(([, value]) => value !== undefined)
  )
}
