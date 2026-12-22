import type { OutdatedPackage } from '../../../core/OutdatedPackage.js'
import type { PackageUpdateGroup } from '../../../core/PackageUpdateGroup.js'
import type { Options } from '../../../options/Options.js'
import type { PackageManager } from '../../../package-manager/PackageManager.js'
import { bodyLimit, notice, reservePullRequestBody } from './pullRequestBodyLimit.js'
import { createNotesSection } from './createNotesSection.js'
import { createPackageUpdateSections } from './createPackageUpdateSections.js'
import { createOutdatedPackagesTable } from './createOutdatedPackagesTable.js'
import type { ReleaseNotesLevel } from './createReleaseNotesSection.js'

interface PackageRenderer {
  name: string
  render: Awaited<ReturnType<typeof createPackageUpdateSections>>
}

const renderDetails = (
  renderers: PackageRenderer[],
  level: ReleaseNotesLevel | 'summaryOnly',
  available: number
): string | undefined => {
  let result = ''
  for (const { name, render } of renderers) {
    const details = level === 'summaryOnly' ? render('summary', false) : render(level, true)
    if (details.length === 0) continue
    const sections = renderers.length === 1
      ? details
      : [`## ${name}`, ...details.map(section => section.replace(/^## /, '### '))]
    result += `\n\n${sections.join('\n\n')}`
    if (result.length > available) return undefined
  }
  return result
}

const compactBody = (updates: OutdatedPackage[], table: string, minimal: string): string => {
  // Drop optional Markdown as complete sections so fences and links stay intact.
  const withoutNotes = `${table}\n\n${minimal}`
  if (withoutNotes.length <= bodyLimit) return withoutNotes
  const list = updates.map(pkg => `- ${pkg.name} ${pkg.currentVersion.version} → ${pkg.newVersion.version}`).join('\n')
  const compact = `${list}\n\n${minimal}`
  return compact.length <= bodyLimit ? compact : minimal
}

/**
 * Builds the Markdown body for a dependency update pull request.
 * @param packagesToUpdate - The dependency update or group to describe.
 * @param options - The settings for the release links and custom body notes.
 * @param packageManager - The source of published versions for release lookup.
 * @returns The complete pull request body.
 */
export const createPullRequestBody = async (
  packagesToUpdate: OutdatedPackage | PackageUpdateGroup,
  options: Pick<Options, 'fetchChangeLogs' | 'prBodyGithubHost' | 'prBodyNotes'>,
  packageManager: Pick<PackageManager, 'getVersions'>
): Promise<string> => {
  const { ending, minimal } = reservePullRequestBody(packagesToUpdate)
  const [first, ...rest] = 'packages' in packagesToUpdate ? packagesToUpdate.packages : [packagesToUpdate]
  const updates = [first, ...rest]
  const table = `This PR updates these packages:\n\n${createOutdatedPackagesTable(first, ...rest)}`
  const notes = options.prBodyNotes === undefined ? [] : [createNotesSection(options.prBodyNotes)]
  const suffix = ['', ...notes, ending].join('\n\n')
  if (table.length + suffix.length > bodyLimit) return compactBody(updates, table, minimal)

  const shortened = `${table}\n\n${notice}`
  const renderers: PackageRenderer[] = []
  for (const update of updates) {
    const render = await createPackageUpdateSections(update, options, packageManager)
    renderers.push({ name: update.name, render })
  }

  // Apply the same cutoff to every package, regardless of its position in the group.
  for (const level of ['all', 'minor', 'major', 'target', 'links', 'summary', 'summaryOnly'] as const) {
    const header = level === 'all' ? table : shortened
    const available = bodyLimit - header.length - suffix.length
    if (available < 0) return compactBody(updates, table, minimal)
    const details = renderDetails(renderers, level, available)
    if (details !== undefined) return header + details + suffix
  }

  return shortened + suffix
}
