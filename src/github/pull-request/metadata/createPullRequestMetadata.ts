import type { OutdatedPackage } from '../../../core/OutdatedPackage.js'
import { createRequirePackageJSON } from '../../../util/createRequirePackageJSON.js'
import type { PullRequestMetadata } from './PullRequestMetadata.js'

const pkg = createRequirePackageJSON(import.meta.url)('../../../../package.json')

/**
 * Builds the metadata used to recognize dependency update pull requests.
 * @param outdatedPackages - All dependencies updated in the pull request.
 * @param groupName - The original name of a named update group.
 * @returns The metadata written to the pull request body.
 */
export const createPullRequestMetadata = (outdatedPackages: readonly OutdatedPackage[], groupName?: string): PullRequestMetadata => {
  return {
    version: pkg.version,
    ...(groupName !== undefined && { groupName }),
    packages: outdatedPackages.map(({
      name,
      currentVersion,
      newVersion,
      level
    }) => ({
      name,
      currentVersion: currentVersion.version,
      newVersion: newVersion.version,
      level
    }))
  }
}
