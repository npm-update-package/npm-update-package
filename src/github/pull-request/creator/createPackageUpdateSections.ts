import type { OutdatedPackage } from '../../../core/OutdatedPackage.js'
import type { Options } from '../../../options/Options.js'
import type { PackageManager } from '../../../package-manager/PackageManager.js'
import { extractRepository } from '../../../package-json/extractRepository.js'
import { readPackageJson } from '../../../package-json/readPackageJson.js'
import { fetchReleases } from '../../releases/fetcher/fetchReleases.js'
import { createPackageDiffsSection } from './createPackageDiffsSection.js'
import { optimizeGitHubUrl } from './optimizeGitHubUrl.js'
import { createReleaseNotesSection } from './createReleaseNotesSection.js'

export type PackageDetailLevel = 'all' | 'summary' | 'summaryOnly'

/**
 * Builds the diff links and optional release notes for one updated dependency.
 * @param outdatedPackage - The dependency update.
 * @param options - The release notes setting.
 * @param packageManager - The source of published versions for release lookup.
 * @returns A renderer that reuses fetched releases across detail levels.
 */
export const createPackageUpdateSections = async (
  outdatedPackage: OutdatedPackage,
  options: Pick<Options, 'fetchChangeLogs'>,
  packageManager: Pick<PackageManager, 'getVersions'>
): Promise<(level: PackageDetailLevel) => string[]> => {
  const installedPackage = await readPackageJson(`node_modules/${outdatedPackage.name}/package.json`)
  const gitRepo = extractRepository(installedPackage)
  const diffs = createPackageDiffsSection({ outdatedPackage, gitRepo })
  let links: string | undefined
  let summary: string | undefined

  if (options.fetchChangeLogs && gitRepo?.isGitHub === true) {
    const releases = await fetchReleases(packageManager, {
      gitRepo,
      packageName: outdatedPackage.name,
      from: outdatedPackage.currentVersion,
      to: outdatedPackage.newVersion
    })
    if (releases.length > 0) {
      links = createReleaseNotesSection(releases)
      const url = optimizeGitHubUrl(`${gitRepo.url.toString()}/releases`)
      summary = `## Release notes\n\n[GitHub Releases](${url.toString()})`
    }
  }

  return level => {
    const sections = level === 'summaryOnly' ? [] : [diffs]
    const notes = level === 'all' ? links : summary
    if (notes !== undefined) sections.push(notes)
    return sections
  }
}
