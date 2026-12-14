import type { Terminal } from '../../terminal/Terminal.js'
import { isNpmVersions } from './NpmVersions.js'

/**
 * Lists the published versions recorded by the npm registry.
 * @param terminal - The command runner for the target project.
 * @param packageName - The npm package name.
 * @returns The versions returned by npm.
 * @throws The npm command fails or its output is not a list of versions.
 */
export const getNpmVersions = async (terminal: Terminal, packageName: string): Promise<string[]> => {
  const output = await terminal.run('npm', 'info', packageName, 'versions', '--json')
  const versions: unknown = JSON.parse(output)

  if (!isNpmVersions(versions)) {
    throw new Error(`Failed to parse versions. versions=${JSON.stringify(versions)}`)
  }

  return versions
}
