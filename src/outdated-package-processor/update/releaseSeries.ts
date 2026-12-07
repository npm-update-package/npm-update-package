import { valid } from 'semver'
import { SemVer } from '../../semver/SemVer.js'

/**
 * Returns the branch series for a release.
 * @param version - The dependency version.
 * @returns A series such as `v2.x` or, for major zero, `v0.3.x`.
 */
export const seriesOf = (version: SemVer): string => version.major === 0 ? `v0.${version.minor}.x` : `v${version.major}.x`

/**
 * Checks whether a branch suffix identifies a release series.
 * @param ref - The branch name with the dependency prefix removed.
 * @param series - The series to match.
 * @returns Whether the suffix names the series, a numbered variant, or a version in that series.
 */
export const isInSeries = (ref: string, series: string): boolean => {
  if (ref === series || (ref.startsWith(`${series}-`) && /^\d+$/.test(ref.slice(series.length + 1)))) {
    return true
  }

  const release = valid(ref)
  return release !== null && seriesOf(SemVer.of(release)) === series
}
