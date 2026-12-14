import { canCompile } from './canCompile.js'
import { compileAllowedVersions } from './compileAllowedVersions.js'

/**
 * Checks whether an allowed-versions pattern is nonblank and can be compiled.
 * @param pattern - The configured SemVer or regular-expression pattern.
 * @returns Whether the pattern is valid.
 */
export const isAllowedVersions = (pattern: string): boolean =>
  pattern.trim() !== '' && canCompile(() => compileAllowedVersions(pattern))
