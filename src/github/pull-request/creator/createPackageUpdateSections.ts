import type { OutdatedPackage } from '../../../core/OutdatedPackage.js'
import type { Options } from '../../../options/Options.js'
import type { PackageManager } from '../../../package-manager/PackageManager.js'
import { extractRepository } from '../../../package-json/extractRepository.js'
import { readPackageJson } from '../../../package-json/readPackageJson.js'
import { fetchReleases } from '../../releases/fetcher/fetchReleases.js'
import { createPackageDiffsSection } from './createPackageDiffsSection.js'
import type { Release } from '../../releases/Release.js'
import { createReleaseNotesSection, type ReleaseNotesLevel } from './createReleaseNotesSection.js'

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
): Promise<(level: ReleaseNotesLevel, shouldIncludeDiffs: boolean) => string[]> => {
  const installedPackage = await readPackageJson(`node_modules/${outdatedPackage.name}/package.json`)
  const gitRepo = extractRepository(installedPackage)
  const diffs = createPackageDiffsSection({ outdatedPackage, gitRepo })
  let releases: Release[] = []

  if (options.fetchChangeLogs && gitRepo?.isGitHub === true) {
    releases = await fetchReleases(packageManager, {
      gitRepo,
      packageName: outdatedPackage.name,
      from: outdatedPackage.currentVersion,
      to: outdatedPackage.newVersion
    })
  }

  const excerpts = new Map<string, string>()
  return (level, shouldIncludeDiffs) => {
    const sections = shouldIncludeDiffs ? [diffs] : []
    if (releases.length > 0) {
      sections.push(createReleaseNotesSection(outdatedPackage.name, releases, outdatedPackage.newVersion.version, level, excerpts))
    }
    return sections
  }
}
