import type { OutdatedPackage } from '../../../core/OutdatedPackage.js'
import type { Options } from '../../../options/Options.js'
import type { PackageManager } from '../../../package-manager/PackageManager.js'
import { extractRepository } from '../../../package-json/extractRepository.js'
import { readPackageJson } from '../../../package-json/readPackageJson.js'
import { fetchReleases } from '../../releases/fetcher/fetchReleases.js'
import { createFooter } from './createFooter.js'
import { createMetadataSection } from './createMetadataSection.js'
import { createNotesSection } from './createNotesSection.js'
import { createOutdatedPackagesTable } from './createOutdatedPackagesTable.js'
import { createPackageDiffsSection } from './createPackageDiffsSection.js'
import { createReleaseNotesSection } from './createReleaseNotesSection.js'

/**
 * Builds the Markdown body for a dependency update pull request.
 * @param outdatedPackage - The dependency update to describe.
 * @param options - The settings for the release links and custom body notes.
 * @param packageManager - The source of published versions for release lookup.
 * @returns The complete pull request body.
 */
export const createPullRequestBody = async (
  outdatedPackage: OutdatedPackage,
  options: Pick<Options, 'fetchInterval' | 'fetchReleaseNotes' | 'prBodyGithubHost' | 'prBodyNotes'>,
  packageManager: Pick<PackageManager, 'getVersions'>
): Promise<string> => {
  const sections: string[] = []
  const outdatedPackagesTable = createOutdatedPackagesTable(outdatedPackage)
  sections.push(`This PR updates these packages:\n\n${outdatedPackagesTable}`)

  const installedPackage = await readPackageJson(`node_modules/${outdatedPackage.name}/package.json`)
  const gitRepo = extractRepository(installedPackage)
  sections.push(createPackageDiffsSection({ outdatedPackage, gitRepo, githubHost: options.prBodyGithubHost }))

  if (options.fetchReleaseNotes && gitRepo?.isGitHub === true) {
    const releases = await fetchReleases(packageManager, {
      gitRepo,
      packageName: outdatedPackage.name,
      from: outdatedPackage.currentVersion,
      to: outdatedPackage.newVersion,
      fetchInterval: options.fetchInterval
    })

    if (releases.length > 0) {
      sections.push(createReleaseNotesSection(releases, options.prBodyGithubHost))
    }
  }

  if (options.prBodyNotes !== undefined) {
    sections.push(createNotesSection(options.prBodyNotes))
  }

  sections.push(
    `---\n${createMetadataSection(outdatedPackage)}`,
    `---\n${createFooter()}`
  )
  return sections.join('\n\n')
}
