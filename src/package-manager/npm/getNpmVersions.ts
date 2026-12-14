import { runCommand } from '../../terminal/runCommand.js'
import { isNpmVersions } from './NpmVersions.js'

/**
 * Lists the published versions recorded by the npm registry.
 * @param packageName - The npm package name.
 * @returns The versions returned by npm.
 * @throws The npm command fails or its output is not a list of versions.
 */
export const getNpmVersions = async (packageName: string): Promise<string[]> => {
  const output = await runCommand('npm', 'info', packageName, 'versions', '--json')
  const versions: unknown = JSON.parse(output)

  if (!isNpmVersions(versions)) {
    throw new Error(`Failed to parse versions. versions=${JSON.stringify(versions)}`)
  }

  return versions
}
