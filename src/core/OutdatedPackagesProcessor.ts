import { logger } from '../logger/logger.js'
import type { OutdatedPackageProcessor } from '../outdated-package-processor/OutdatedPackageProcessor.js'
import type { OutdatedPackage } from './OutdatedPackage.js'
import type { OutdatedPackageResult } from './OutdatedPackageResult.js'

export class OutdatedPackagesProcessor {
  private readonly outdatedPackageProcessor: OutdatedPackageProcessor

  constructor (outdatedPackageProcessor: OutdatedPackageProcessor) {
    this.outdatedPackageProcessor = outdatedPackageProcessor
  }

  async process (outdatedPackages: OutdatedPackage[]): Promise<OutdatedPackageResult[]> {
    const results: OutdatedPackageResult[] = []

    for (const outdatedPackage of outdatedPackages) {
      logger.debug(`outdatedPackage=${JSON.stringify(outdatedPackage)}`)
      const result = await this.outdatedPackageProcessor.process(outdatedPackage)
      results.push(result)
    }

    return results
  }
}
