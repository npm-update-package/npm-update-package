import { getMinimumVersion } from './getMinimumVersion.js'

/**
 * Converts a Node.js version or engine range to the matching type release series.
 * @param version - The raw Node.js setting.
 * @returns The allowed range, or undefined if no usable minimum exists.
 */
export const getNodeTypesRange = (version: unknown): string | undefined => {
  if (typeof version !== 'string') {
    return undefined
  }
  const value = version.trim()
  const minimum = getMinimumVersion(value)
  if (minimum === undefined || minimum.version === '0.0.0') {
    return undefined
  }

  const isMajorOnly = /^(?:>=|=|\^|~)?\s*v?\d+(?:\.[xX*])?$/.test(value)
  return isMajorOnly ? `^${minimum.major}.0.0` : `~${minimum.major}.${minimum.minor}.0`
}
