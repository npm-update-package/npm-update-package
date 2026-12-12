import { canCompile } from './canCompile.js'
import { compileAllowedVersions } from './compileAllowedVersions.js'

export const isAllowedVersions = (pattern: string): boolean =>
  pattern.trim() !== '' && canCompile(() => compileAllowedVersions(pattern))
