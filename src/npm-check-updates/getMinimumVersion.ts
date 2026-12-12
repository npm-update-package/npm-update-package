import { minVersion, validRange } from 'semver'

export const getMinimumVersion = (range: string | undefined): NonNullable<ReturnType<typeof minVersion>> | undefined => {
  return range === undefined || validRange(range) === null ? undefined : (minVersion(range) ?? undefined)
}
