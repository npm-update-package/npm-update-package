export interface Options {
  pretty?: boolean
}

export const toJSON = (value: unknown, options?: Options): string => {
  const pretty = options?.pretty ?? false
  const indentation = pretty ? 2 : undefined
  return JSON.stringify(value, undefined, indentation)
}
