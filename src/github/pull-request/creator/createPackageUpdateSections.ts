import type { OutdatedPackage } from '../../../core/OutdatedPackage.js'
import type { Options } from '../../../options/Options.js'
import type { PackageManager } from '../../../package-manager/PackageManager.js'
import { extractRepository } from '../../../package-json/extractRepository.js'
import { readPackageJson } from '../../../package-json/readPackageJson.js'
import { fetchReleases } from '../../releases/fetcher/fetchReleases.js'
import { createPackageDiffsSection } from './createPackageDiffsSection.js'
import { createReleaseNotesSection } from './createReleaseNotesSection.js'

/**
 * Builds the diff links and optional release notes for one updated dependency.
 * @param outdatedPackage - The dependency update.
 * @param options - The release notes and GitHub link settings.
 * @param packageManager - The source of published versions for release lookup.
 * @param excerptBudget - Maximum changelog text for this dependency.
 * @returns The Markdown sections for the dependency.
 */
export const createPackageUpdateSections = async (
  outdatedPackage: OutdatedPackage,
  options: Pick<Options, 'fetchChangeLogs' | 'prBodyGithubHost'>,
  packageManager: Pick<PackageManager, 'getVersions'>,
  excerptBudget: number
): Promise<string[]> => {
  const sections: string[] = []
  const installedPackage = await readPackageJson(`node_modules/${outdatedPackage.name}/package.json`)
  const gitRepo = extractRepository(installedPackage)
  sections.push(createPackageDiffsSection({ outdatedPackage, gitRepo, githubHost: options.prBodyGithubHost }))

  if (options.fetchChangeLogs && gitRepo?.isGitHub === true) {
    const releases = await fetchReleases(packageManager, {
      gitRepo,
      packageName: outdatedPackage.name,
      from: outdatedPackage.currentVersion,
      to: outdatedPackage.newVersion
    })

    if (releases.length > 0) {
      sections.push(createReleaseNotesSection(outdatedPackage.name, releases, options.prBodyGithubHost, excerptBudget))
    }
  }
  return sections
}
