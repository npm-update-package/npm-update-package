import type { OutdatedPackage } from '../../../core/OutdatedPackage.js'
import type { PackageUpdateGroup } from '../../../core/PackageUpdateGroup.js'
import { compileBooleanPackageRules } from '../../../options/compileBooleanPackageRules.js'
import type { Options } from '../../../options/Options.js'
import type { PackageManager } from '../../../package-manager/PackageManager.js'
import { createFooter } from './createFooter.js'
import { createMetadataSection } from './createMetadataSection.js'
import { createNotesSection } from './createNotesSection.js'
import { createPackageUpdateSections } from './createPackageUpdateSections.js'
import { createOutdatedPackagesTable } from './createOutdatedPackagesTable.js'

/**
 * Builds the Markdown body for a dependency update pull request.
 * @param packagesToUpdate - The dependency update or group to describe.
 * @param options - The settings for the release links and custom body notes.
 * @param packageManager - The source of published versions for release lookup.
 * @returns The complete pull request body.
 */
export const createPullRequestBody = async (
  packagesToUpdate: OutdatedPackage | PackageUpdateGroup,
  options: Pick<Options, 'fetchInterval' | 'fetchReleaseNotes' | 'packageRules' | 'prBodyGithubHost' | 'prBodyNotes'>,
  packageManager: Pick<PackageManager, 'getVersions'>
): Promise<string> => {
  const sections: string[] = []
  const [first, ...rest] = 'packages' in packagesToUpdate ? packagesToUpdate.packages : [packagesToUpdate]
  const outdatedPackagesTable = createOutdatedPackagesTable(first, ...rest)
  sections.push(`This PR updates these packages:\n\n${outdatedPackagesTable}`)

  const shouldFetchReleaseNotes = compileBooleanPackageRules(
    options.packageRules ?? [], rule => rule.fetchReleaseNotes, options.fetchReleaseNotes
  )
  for (const update of [first, ...rest]) {
    const details = await createPackageUpdateSections(update, {
      ...options,
      fetchReleaseNotes: shouldFetchReleaseNotes(update.name)
    }, packageManager)
    if (rest.length === 0) {
      sections.push(...details)
    } else {
      sections.push(`## ${update.name}`, ...details.map(section => section.replace(/^## /, '### ')))
    }
  }

  if (options.prBodyNotes !== undefined) {
    sections.push(createNotesSection(options.prBodyNotes))
  }

  sections.push(
    `---\n${createMetadataSection(packagesToUpdate)}`,
    `---\n${createFooter()}`
  )
  return sections.join('\n\n')
}
