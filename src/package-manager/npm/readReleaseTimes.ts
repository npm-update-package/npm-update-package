import { record, string } from 'io-ts'
import { runCommand } from '../../terminal/runCommand.js'

const ReleaseTimes = record(string, string)

/**
 * Reads npm publication timestamps for the versions of a package.
 * @param name - The dependency name from the manifest.
 * @returns The registry timestamp map, including version keys.
 * @throws The registry response is not a string-to-string timestamp map.
 */
export const readReleaseTimes = async (name: string): Promise<Record<string, string>> => {
  const times: unknown = JSON.parse(await runCommand('npm', 'view', '--json', '--', name, 'time'))
  if (!ReleaseTimes.is(times)) {
    throw new Error(`Unexpected npm release times for ${name}.`)
  }
  return times
}
