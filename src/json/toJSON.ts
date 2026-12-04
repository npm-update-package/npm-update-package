export interface Options {
  pretty?: boolean
}

export const toJSON = (value: unknown, options?: Options): string => {
  const pretty = options?.pretty ?? false
  if (pretty) {
    return JSON.stringify(value, undefined, 2)
  }
  return JSON.stringify(value)
}
