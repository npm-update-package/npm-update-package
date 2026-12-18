import { valid } from 'semver'

/**
 * Converts a Node.js version to a range for `@types/node` with the same major and optional minor.
 * @param version - The project's Node.js setting.
 * @returns The allowed range, or undefined for an unsupported setting.
 */
export const getNodeTypesRange = (version: unknown): string | undefined => {
  if (typeof version !== 'string' || !/^v?\d+(?:\.\d+){0,2}$/.test(version)) {
    return undefined
  }
  const [major, minor, patch = '0'] = version.replace(/^v/, '').split('.', 3)
  if (valid(`${major}.${minor ?? '0'}.${patch}`) === null) {
    return undefined
  }
  return minor === undefined ? `^${major}.0.0` : `~${major}.${minor}.0`
}
