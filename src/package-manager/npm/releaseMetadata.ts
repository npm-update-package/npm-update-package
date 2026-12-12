import { partial, record, string, type, intersection } from 'io-ts'
import type { Terminal } from '../../terminal/Terminal.js'

const Release = intersection([type({ version: string }), partial({ deprecated: string })])
const ReleaseTimes = record(string, string)

export const readReleaseTimes = async (terminal: Terminal, name: string): Promise<Record<string, string>> => {
  const times: unknown = JSON.parse(await terminal.run('npm', 'view', '--json', '--', name, 'time'))
  if (!ReleaseTimes.is(times)) {
    throw new Error(`Unexpected npm release times for ${name}.`)
  }
  return times
}

export const isReleaseDeprecated = async (terminal: Terminal, name: string, version: string): Promise<boolean> => {
  const spec = `${name}@${version}`
  const release: unknown = JSON.parse(await terminal.run('npm', 'view', '--json', '--', spec, 'name', 'version', 'deprecated'))
  if (!Release.is(release) || release.version !== version) {
    throw new Error(`Unexpected npm release metadata for ${spec}.`)
  }
  return Boolean(release.deprecated)
}
