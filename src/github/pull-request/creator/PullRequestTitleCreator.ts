import mustache from 'mustache'
import type { OutdatedPackage } from '../../../core/OutdatedPackage.js'

export class PullRequestTitleCreator {
  private readonly template: string

  constructor (template: string) {
    this.template = template
  }

  create (outdatedPackage: OutdatedPackage): string {
    const packageName = outdatedPackage.name
    const currentVersion = outdatedPackage.currentVersion.version
    const newVersion = outdatedPackage.newVersion.version
    const level = outdatedPackage.level
    const dependencyType = outdatedPackage.dependencyType
    return mustache.render(this.template, {
      packageName,
      currentVersion,
      newVersion,
      level,
      dependencyType
    })
  }
}
