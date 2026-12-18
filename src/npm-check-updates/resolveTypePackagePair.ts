import type { LockedPackageVersion } from '../package-manager/PackageManager.js'
import type { NpmLockfileContents } from '../package-manager/npm/NpmLockfile.js'
import type { CheckWithVersionConstraintsOptions } from './CheckWithVersionConstraintsOptions.js'
import { findEligibleRelease } from './findEligibleRelease.js'
import { getTypePackageVersionsByMinor } from './getTypePackageVersionsByMinor.js'
import type { TypePackagePair } from './TypePackagePair.js'

/**
 * Resolves the newest common major and minor without downgrading either dependency.
 * @param pair - The runtime and type definition dependency names.
 * @param parameters - The manifest, selected dependency sections, and version rules.
 * @param lockfile - Current npm resolutions, if available.
 * @param cutoff - The latest allowed publication time, if configured.
 * @returns The updates to apply and the resolution to preserve when only one dependency changes.
 */
export const resolveTypePackagePair = async (
  pair: TypePackagePair,
  parameters: Pick<CheckWithVersionConstraintsOptions, 'pkg' | 'dependencyTypes' | 'rules'>,
  lockfile: NpmLockfileContents | undefined,
  cutoff: number | undefined
): Promise<{ updates: LockedPackageVersion[]; unchangedPackage?: LockedPackageVersion } | undefined> => {
  const { runtime, types } = pair
  const [runtimeVersions, typeVersions] = await Promise.all([
    getTypePackageVersionsByMinor(runtime, parameters, lockfile),
    getTypePackageVersionsByMinor(types, parameters, lockfile)
  ])
  if (runtimeVersions === undefined || typeVersions === undefined) {
    return undefined
  }
  const currentRuntime = runtimeVersions.current
  const currentTypes = typeVersions.current

  for (const [minor, runtimeCandidates] of runtimeVersions.byMinor) {
    const typesCandidates = typeVersions.byMinor.get(minor)
    if (typesCandidates === undefined) {
      continue
    }
    const [runtimeTarget, typesTarget] = await Promise.all([
      runtimeCandidates.length === 0 ? undefined : findEligibleRelease(runtime, runtimeCandidates, cutoff),
      typesCandidates.length === 0 ? undefined : findEligibleRelease(types, typesCandidates, cutoff)
    ])
    const releases = [
      { name: runtime, target: runtimeTarget, current: currentRuntime },
      { name: types, target: typesTarget, current: currentTypes }
    ]
    if (releases.some(({ target, current }) => target === undefined && minor !== `${current.major}.${current.minor}`)) {
      continue
    }

    const updates = releases
      .map(({ name, target }) => target === undefined ? undefined : { name, version: target })
      .filter(update => update !== undefined)
    if (updates.length === 0) {
      return undefined
    }
    const unchanged = releases.find(({ target }) => target === undefined)
    return {
      updates,
      ...(unchanged !== undefined && { unchangedPackage: { name: unchanged.name, version: unchanged.current.version } })
    }
  }
  return undefined
}
