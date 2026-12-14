import { partial, record, string, type TypeOf } from 'io-ts'

const LockedPackages = record(string, partial({ version: string }))

/** The top-level package data in modern and legacy npm lockfiles. */
export const NpmLockfile = partial({
  packages: LockedPackages,
  dependencies: LockedPackages
})

/** The validated fields used to find a directly resolved version. */
export type NpmLockfileContents = TypeOf<typeof NpmLockfile>
