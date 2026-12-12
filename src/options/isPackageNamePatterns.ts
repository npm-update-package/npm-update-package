import { canCompile } from './canCompile.js'
import { compilePackageNamePatterns } from './compilePackageNamePatterns.js'

export const isPackageNamePatterns = (patterns: string[]): boolean =>
  patterns.length > 0 &&
  patterns.every(pattern => pattern.trim() !== '') &&
  (patterns.length === 1 || !patterns.includes('*')) &&
  canCompile(() => compilePackageNamePatterns(patterns))
