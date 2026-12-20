import { setTimeout } from 'node:timers/promises'
import { gt, lte, valid } from 'semver'
import type { GitRepository } from '../../../git/GitRepository.js'
import type { PackageManager } from '../../../package-manager/PackageManager.js'
import type { SemVer } from '../../../semver/SemVer.js'
import type { Release } from '../Release.js'
import { fetchChangeLog } from './fetchChangeLog.js'

interface FetchReleasesParams {
  gitRepo: GitRepository
  packageName: string
  from: SemVer
  to: SemVer
  fetchInterval: number
}

/**
 * Checks one changelog per dependency and looks up GitHub releases only for missing entries.
 * @param packageManager - The source of the dependency's published versions.
 * @param params - The dependency, its repository, version range, and delay between requests in milliseconds.
 * @returns The releases that exist, in the order of the published versions.
 */
export const fetchReleases = async (
  packageManager: Pick<PackageManager, 'getVersions'>,
  params: FetchReleasesParams
): Promise<Release[]> => {
  const { gitRepo, packageName, from, to, fetchInterval } = params
  let versions: string[]
  try {
    versions = await packageManager.getVersions(packageName)
  } catch {
    return []
  }
  const tags = versions.filter(version => valid(version))
    .filter(version => gt(version, from.version))
    .filter(version => lte(version, to.version))
    .map(version => `v${version}`)
  if (tags.length === 0) return []

  const changes = await fetchChangeLog(gitRepo)
  const releases: Release[] = []
  for (const tag of tags) {
    const entry = changes.get(tag)
    if (entry !== undefined) {
      releases.push({ tag, url: `${gitRepo.url.toString()}/blob/HEAD/CHANGELOG.md`, changes: entry })
      continue
    }

    await setTimeout(fetchInterval)
    const url = `${gitRepo.url.toString()}/releases/tag/${tag}`
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(10000) })
      if (response.ok) releases.push({ tag, url })
      await response.body?.cancel()
    } catch {
      // A failed lookup should not suppress other versions or prevent PR creation.
    }
  }

  return releases
}
