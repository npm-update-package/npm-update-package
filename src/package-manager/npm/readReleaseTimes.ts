import { record, string } from 'io-ts'
import type { Terminal } from '../../terminal/Terminal.js'

const ReleaseTimes = record(string, string)

export const readReleaseTimes = async (terminal: Terminal, name: string): Promise<Record<string, string>> => {
  const times: unknown = JSON.parse(await terminal.run('npm', 'view', '--json', '--', name, 'time'))
  if (!ReleaseTimes.is(times)) {
    throw new Error(`Unexpected npm release times for ${name}.`)
  }
  return times
}
