import type { Terminal } from '../../terminal/Terminal.js'

const DAY_MS = 24 * 60 * 60 * 1000

const parseMinimumReleaseAge = (value: string): number => {
  const match = /^(\d+(?:\.\d+)?)([dhm])?$/.exec(value.trim())
  if (match === null) {
    return 0
  }
  const [, amount, unit] = match
  const days = Number(amount)
  switch (unit) {
    case 'm':
      return days / 1440
    case 'h':
      return days / 24
    default:
      return days
  }
}

export const getReleaseAgeCutoff = async (terminal: Terminal): Promise<number | undefined> => {
  const minimumReleaseAge = parseMinimumReleaseAge(await terminal.run('npm', 'config', 'get', 'min-release-age'))
  return minimumReleaseAge > 0 ? Date.now() - minimumReleaseAge * DAY_MS : undefined
}
