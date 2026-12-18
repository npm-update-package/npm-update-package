import type { OutdatedPackage } from '../../../core/OutdatedPackage.js'

/**
 * Builds the table of updates in a pull request.
 * @param first - The first dependency update.
 * @param rest - The other updates included in the pull request.
 * @returns The Markdown table of package names and versions.
 */
export const createOutdatedPackagesTable = (first: OutdatedPackage, ...rest: OutdatedPackage[]): string => {
  const rows = [first, ...rest].map(outdatedPackage => {
    const packageName = outdatedPackage.name
    const packageLink = `[${packageName}](https://www.npmjs.com/package/${packageName})`
    const dependencyType = outdatedPackage.dependencyType
    const level = outdatedPackage.level
    const currentVersion = outdatedPackage.currentVersion.version
    const currentVersionLink = `[\`${currentVersion}\`](https://www.npmjs.com/package/${packageName}/v/${currentVersion})`
    const newVersion = outdatedPackage.newVersion.version
    const newVersionLink = `[\`${newVersion}\`](https://www.npmjs.com/package/${packageName}/v/${newVersion})`
    return `|${packageLink}|${dependencyType}|${level}|${currentVersionLink}|${newVersionLink}|`
  })
  return `|Package|Dependency type|Level|Current version|New version|
|---|---|---|---|---|
${rows.join('\n')}`
}
