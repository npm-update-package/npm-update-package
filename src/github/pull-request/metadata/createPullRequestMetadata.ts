import type { OutdatedPackage } from '../../../core/OutdatedPackage.js'
import { createRequirePackageJSON } from '../../../util/createRequirePackageJSON.js'
import type { PullRequestMetadata } from './PullRequestMetadata.js'

const pkg = createRequirePackageJSON(import.meta.url)('../../../../package.json')

/**
 * Builds the metadata embedded in an npm-update-package pull request.
 * @param outdatedPackages - The dependency updates described by the pull request.
 * @param headSha - The most recent managed commit ID, when tracked by the strategy.
 * @returns The dependency versions and npm-update-package version to embed.
 */
export const createPullRequestMetadata = (outdatedPackages: OutdatedPackage[], headSha?: string): PullRequestMetadata => {
  return {
    version: pkg.version,
    ...(headSha !== undefined && { headSha }),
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
