import type { OutdatedPackage } from '../../../core/OutdatedPackage.js'
import type { Options } from '../../../options/Options.js'
import type { PackageManager } from '../../../package-manager/PackageManager.js'
import { createFooter } from './createFooter.js'
import { createMetadataSection } from './createMetadataSection.js'
import { createNotesSection } from './createNotesSection.js'
import { createPackageUpdateSections } from './createPackageUpdateSections.js'
import { createOutdatedPackagesTable } from './createOutdatedPackagesTable.js'

/**
 * Builds the Markdown body for a dependency update pull request.
 * @param outdatedPackage - The dependency update to describe.
 * @param options - The settings for the release links and custom body notes.
 * @param packageManager - The source of published versions for release lookup.
 * @param additionalPackages - Other dependency updates in the same pull request.
 * @returns The complete pull request body.
 */
export const createPullRequestBody = async (
  outdatedPackage: OutdatedPackage,
  options: Pick<Options, 'fetchInterval' | 'fetchReleaseNotes' | 'prBodyGithubHost' | 'prBodyNotes'>,
  packageManager: Pick<PackageManager, 'getVersions'>,
  ...additionalPackages: OutdatedPackage[]
): Promise<string> => {
  const sections: string[] = []
  const outdatedPackagesTable = createOutdatedPackagesTable(outdatedPackage, ...additionalPackages)
  sections.push(`This PR updates these packages:\n\n${outdatedPackagesTable}`)

  for (const update of [outdatedPackage, ...additionalPackages]) {
    const details = await createPackageUpdateSections(update, options, packageManager)
    if (additionalPackages.length === 0) {
      sections.push(...details)
    } else {
      sections.push(`## ${update.name}`, ...details.map(section => section.replace(/^## /, '### ')))
    }
  }

  if (options.prBodyNotes !== undefined) {
    sections.push(createNotesSection(options.prBodyNotes))
  }

  sections.push(
    `---\n${createMetadataSection(outdatedPackage, ...additionalPackages)}`,
    `---\n${createFooter()}`
  )
  return sections.join('\n\n')
}
