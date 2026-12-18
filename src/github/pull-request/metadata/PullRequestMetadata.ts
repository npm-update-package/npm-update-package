import {
  array,
  intersection,
  literal,
  partial,
  string,
  type,
  union,
  type TypeOf
} from 'io-ts'
import { SemVerLevel } from '../../../semver/SemVerLevel.js'

const PackageUpdates = type({
  version: string,
  packages: array(type({
    name: string,
    currentVersion: string,
    newVersion: string,
    level: union([literal(SemVerLevel.Major), literal(SemVerLevel.Minor), literal(SemVerLevel.Patch)])
  }))
})

const PullRequestMetadata = intersection([PackageUpdates, partial({ groupName: string })])
// eslint-disable-next-line @typescript-eslint/no-redeclare
export type PullRequestMetadata = TypeOf<typeof PullRequestMetadata>
export const isPullRequestMetadata = PullRequestMetadata.is
