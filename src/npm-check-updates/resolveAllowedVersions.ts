import { partial, record, string, type, intersection } from 'io-ts'
import { gt, prerelease, rsort, satisfies } from 'semver'
import { Npm } from '../package-manager/npm/Npm.js'
import type { Terminal } from '../terminal/Terminal.js'

const Release = intersection([type({ version: string }), partial({ deprecated: string })])
const ReleaseTimes = record(string, string)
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

const readReleaseTimes = async (terminal: Terminal, name: string): Promise<Record<string, string>> => {
  const times: unknown = JSON.parse(await terminal.run('npm', 'view', '--json', '--', name, 'time'))
  if (!ReleaseTimes.is(times)) {
    throw new Error(`Unexpected npm release times for ${name}.`)
  }
  return times
}

const isDeprecated = async (terminal: Terminal, name: string, version: string): Promise<boolean> => {
  const spec = `${name}@${version}`
  const release: unknown = JSON.parse(await terminal.run('npm', 'view', '--json', '--', spec, 'name', 'version', 'deprecated'))
  if (!Release.is(release) || release.version !== version) {
    throw new Error(`Unexpected npm release metadata for ${spec}.`)
  }
  return Boolean(release.deprecated)
}

const findEligibleRelease = async (
  terminal: Terminal,
  name: string,
  versions: string[],
  cutoff: number | undefined
): Promise<string | undefined> => {
  const releaseTimes = cutoff === undefined ? {} : await readReleaseTimes(terminal, name)
  for (const version of rsort(versions)) {
    const isOldEnough = cutoff === undefined || Date.parse(releaseTimes[version] ?? '') <= cutoff
    if (isOldEnough && !await isDeprecated(terminal, name, version)) {
      return version
    }
  }
  return undefined
}

export const resolveAllowedVersions = async (
  terminal: Terminal,
  constrainedPackages: Array<{ name: string; currentVersion: string; ranges: string[] }>
): Promise<Record<string, string>> => {
  const npm = new Npm(terminal)
  const minimumReleaseAge = parseMinimumReleaseAge(await terminal.run('npm', 'config', 'get', 'min-release-age'))
  const cutoff = minimumReleaseAge > 0 ? Date.now() - minimumReleaseAge * DAY_MS : undefined
  const selectedVersions: Record<string, string> = Object.create(null) as Record<string, string>

  for (const { name, currentVersion, ranges } of constrainedPackages) {
    const versions = await npm.getVersions(name)
    const eligibleVersions = versions.filter(version =>
      prerelease(version) === null &&
      ranges.every(range => satisfies(version, range)) &&
      gt(version, currentVersion)
    )
    if (eligibleVersions.length === 0) {
      continue
    }

    const version = await findEligibleRelease(terminal, name, eligibleVersions, cutoff)
    if (version !== undefined) {
      selectedVersions[name] = version
    }
  }

  return selectedVersions
}
