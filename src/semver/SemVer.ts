/** The normalized version string and its numeric components. */
export interface SemVer {
  readonly version: string
  readonly major: number
  readonly minor: number
  readonly patch: number
}
