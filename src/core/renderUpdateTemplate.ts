import mustache from 'mustache'
import type { OutdatedPackage } from './OutdatedPackage.js'

/**
 * Renders a commit message or pull request title for a dependency update.
 * @param template - The Mustache template.
 * @param outdatedPackage - The update that supplies the template variables.
 * @returns The rendered message or title.
 */
export const renderUpdateTemplate = (template: string, outdatedPackage: OutdatedPackage): string => {
  const packageName = outdatedPackage.name
  const currentVersion = outdatedPackage.currentVersion.version
  const newVersion = outdatedPackage.newVersion.version
  const level = outdatedPackage.level
  const dependencyType = outdatedPackage.dependencyType
  return mustache.render(template, {
    packageName,
    currentVersion,
    newVersion,
    level,
    dependencyType
  })
}
