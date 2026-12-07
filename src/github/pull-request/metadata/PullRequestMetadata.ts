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

const packageMetadata = type({
  name: string,
  currentVersion: string,
  newVersion: string,
  level: union([literal(SemVerLevel.Major), literal(SemVerLevel.Minor), literal(SemVerLevel.Patch)])
})

const PullRequestMetadata = intersection([
  type({ version: string, packages: array(packageMetadata) }),
  // PRs created before the update strategy have no recorded head commit.
  partial({ headSha: string })
])
// eslint-disable-next-line @typescript-eslint/no-redeclare
export type PullRequestMetadata = TypeOf<typeof PullRequestMetadata>
export const isPullRequestMetadata = PullRequestMetadata.is
