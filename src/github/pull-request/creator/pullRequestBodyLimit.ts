import type { OutdatedPackage } from '../../../core/OutdatedPackage.js'
import type { PackageUpdateGroup } from '../../../core/PackageUpdateGroup.js'
import { createFooter } from './createFooter.js'
import { createMetadataSection } from './createMetadataSection.js'

export const bodyLimit = 50000
export const notice = '> This pull request description was shortened to fit the size limit.'

/**
 * Reserves the mandatory sections and rejects impossible updates before pushing.
 * @param update - The dependency or group tracked by this pull request.
 * @returns The mandatory ending and the smallest usable description.
 */
export const reservePullRequestBody = (update: OutdatedPackage | PackageUpdateGroup): { ending: string, minimal: string } => {
  const ending = `---\n${createMetadataSection(update)}\n\n---\n${createFooter()}`
  const minimal = `${notice}\n\n${ending}`
  if (minimal.length > bodyLimit) {
    throw new Error('Pull request metadata exceeds the body size limit. Reduce the size of the update group.')
  }
  return { ending, minimal }
}
