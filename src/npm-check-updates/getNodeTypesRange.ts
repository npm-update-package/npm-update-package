import type { Options } from '../options/Options.js'
import { getMinimumVersion } from './getMinimumVersion.js'

/**
 * Converts a Node.js version or engine range to the matching type release series.
 * @param version - The raw Node.js setting.
 * @param source - Only engines.node accepts SemVer ranges.
 * @returns The allowed range, or undefined if no usable minimum exists.
 */
export const getNodeTypesRange = (version: unknown, source: Options['nodeVersionSource']): string | undefined => {
  if (typeof version !== 'string') {
    return undefined
  }
  const value = version.trim()
  if (source !== 'engines.node' && !/^v?\d+(?:\.\d+){0,2}$/.test(value)) {
    return undefined
  }

  const minimum = getMinimumVersion(value)
  if (minimum === undefined || minimum.version === '0.0.0') {
    return undefined
  }

  const isMajorOnly = /^(?:>=|=|\^|~)?\s*v?\d+(?:\.[xX*])?$/.test(value)
  return isMajorOnly ? `^${minimum.major}.0.0` : `~${minimum.major}.${minimum.minor}.0`
}
