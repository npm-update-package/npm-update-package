/** A selected runtime dependency and its separately published type definitions. */
export interface TypePackagePair {
  runtime: string
  types: string
  groupName: string | undefined
}
