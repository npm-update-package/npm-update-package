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
 * @param options - The release notes and GitHub link settings.
 * @param packageManager - The source of published versions for release lookup.
 * @returns A renderer that reuses fetched releases across detail levels.
 */
export const createPackageUpdateSections = async (
  outdatedPackage: OutdatedPackage,
  options: Pick<Options, 'fetchChangeLogs' | 'prBodyGithubHost'>,
  packageManager: Pick<PackageManager, 'getVersions'>
): Promise<(level: ReleaseNotesLevel, shouldIncludeDiffs: boolean) => string[]> => {
  const installedPackage = await readPackageJson(`node_modules/${outdatedPackage.name}/package.json`)
  const gitRepo = extractRepository(installedPackage)
  const diffs = createPackageDiffsSection({ outdatedPackage, gitRepo, githubHost: options.prBodyGithubHost })
  let releases: Release[] = []

  if (options.fetchChangeLogs && gitRepo?.isGitHub === true) {
    releases = await fetchReleases(packageManager, {
      gitRepo,
      packageName: outdatedPackage.name,
      from: outdatedPackage.currentVersion,
      to: outdatedPackage.newVersion
    })
  }

  return (level, shouldIncludeDiffs) => {
    const sections = shouldIncludeDiffs ? [diffs] : []
    if (releases.length > 0) {
      sections.push(createReleaseNotesSection(outdatedPackage.name, releases, options.prBodyGithubHost, outdatedPackage.newVersion.version, level))
    }
    return sections
  }
}
