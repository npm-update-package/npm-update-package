import { setTimeout } from 'node:timers/promises'
import { gt, gte, lte, valid } from 'semver'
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
 * Prefers GitHub releases and fills gaps for newer versions from one changelog per dependency.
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
    .filter(version => gte(version, from.version))
    .filter(version => lte(version, to.version))
    .map(version => `v${version}`)
  const releases: Release[] = []
  let changes: Map<string, string> | undefined

  for (const [i, tag] of tags.entries()) {
    if (i > 0) {
      await setTimeout(fetchInterval)
    }

    const url = `${gitRepo.url.toString()}/releases/tag/${tag}`
    let response: Response | undefined
    try {
      response = await fetch(url, { signal: AbortSignal.timeout(10000) })
      await response.body?.cancel()
    } catch {
      // The release page is optional. Try the changelog when GitHub is unavailable.
    }
    if (response?.ok === true) {
      releases.push({ tag, url })
    } else if (gt(tag, from.version)) {
      if (changes === undefined) {
        await setTimeout(fetchInterval)
        changes = await fetchChangeLog(gitRepo)
      }
      const entry = changes.get(tag)
      if (entry !== undefined) {
        releases.push({ tag, url: `${gitRepo.url.toString()}/blob/HEAD/CHANGELOG.md`, changes: entry })
      }
    }
  }

  return releases
}
