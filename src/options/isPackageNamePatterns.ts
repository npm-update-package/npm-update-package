import { canCompile } from './canCompile.js'
import { compilePackageNamePatterns } from './compilePackageNamePatterns.js'

/**
 * Checks whether a list of package-name patterns is valid.
 * @param patterns - The configured patterns, with `*` or `**` permitted only as the sole entry.
 * @returns Whether the list is nonempty, contains no blank entries, and can be compiled.
 */
export const isPackageNamePatterns = (patterns: string[]): boolean =>
  patterns.length > 0 &&
  patterns.every(pattern => pattern.trim() !== '') &&
  (patterns.length === 1 || patterns.every(pattern => pattern !== '*' && pattern !== '**')) &&
  canCompile(() => compilePackageNamePatterns(patterns))
