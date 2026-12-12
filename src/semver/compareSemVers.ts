import { diff } from 'semver'
import type { SemVer } from './SemVer.js'
import {
  isSemVerLevel,
  type SemVerLevel
} from './SemVerLevel.js'

export const compareSemVers = (version1: SemVer, version2: SemVer): SemVerLevel | undefined => {
  const level = diff(version1.version, version2.version)
  return isSemVerLevel(level) ? level : undefined
}
