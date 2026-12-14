import { intersection, partial, string, type } from 'io-ts'
import type { Terminal } from '../../terminal/Terminal.js'

const Release = intersection([type({ version: string }), partial({ deprecated: string })])

/**
 * Reads the deprecation status of an exact release from npm.
 * @param terminal - The command runner for the target project.
 * @param name - The dependency name from the manifest.
 * @param version - The exact version to check.
 * @returns Whether the registry supplied a nonempty deprecation message.
 * @throws The registry response does not describe the requested release.
 */
export const isReleaseDeprecated = async (terminal: Terminal, name: string, version: string): Promise<boolean> => {
  const spec = `${name}@${version}`
  const release: unknown = JSON.parse(await terminal.run('npm', 'view', '--json', '--', spec, 'name', 'version', 'deprecated'))
  if (!Release.is(release) || release.version !== version) {
    throw new Error(`Unexpected npm release metadata for ${spec}.`)
  }
  return Boolean(release.deprecated)
}
