import { setTimeout } from 'node:timers/promises'
import { gte, lte, valid } from 'semver'
import type { GitRepository } from '../../../git/GitRepository.js'
import type { PackageManager } from '../../../package-manager/PackageManager.js'
import type { SemVer } from '../../../semver/SemVer.js'
import type { Release } from '../Release.js'
import { fetchReleaseByTag } from './fetchReleaseByTag.js'

interface FetchReleasesParams {
  gitRepo: GitRepository
  packageName: string
  from: SemVer
  to: SemVer
  fetchInterval: number
}

/**
 * Finds GitHub releases for published versions in an inclusive version range.
 * @param packageManager - The source of the dependency's published versions.
 * @param params - The dependency, its repository, version range, and delay between requests in milliseconds.
 * @returns The releases that exist, in the order of the published versions.
 */
export const fetchReleases = async (
  packageManager: Pick<PackageManager, 'getVersions'>,
  params: FetchReleasesParams
): Promise<Release[]> => {
  const { gitRepo, packageName, from, to, fetchInterval } = params
  const versions = await packageManager.getVersions(packageName)
  const tags = versions.filter(version => valid(version))
    .filter(version => gte(version, from.version))
    .filter(version => lte(version, to.version))
    .map(version => `v${version}`)
  const releases: Release[] = []

  for (const [i, tag] of tags.entries()) {
    if (i > 0) {
      await setTimeout(fetchInterval)
    }

    const release = await fetchReleaseByTag(gitRepo, tag)
    if (release !== undefined) {
      releases.push(release)
    }
  }

  return releases
}
