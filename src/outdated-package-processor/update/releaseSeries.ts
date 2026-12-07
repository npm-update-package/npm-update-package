import { valid } from 'semver'
import { SemVer } from '../../semver/SemVer.js'

export const seriesOf = ({ major, minor }: SemVer): string => major === 0 ? `v0.${minor}.x` : `v${major}.x`

export const isInSeries = (ref: string, series: string): boolean => {
  if (ref === series || (ref.startsWith(`${series}-`) && /^\d+$/.test(ref.slice(series.length + 1)))) {
    return true
  }

  const release = valid(ref)
  return release !== null && seriesOf(SemVer.of(release)) === series
}
