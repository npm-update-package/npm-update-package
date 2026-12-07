import { coerce } from 'semver'

export class SemVer {
  readonly version: string
  readonly major: number
  readonly minor: number
  readonly patch: number

  private constructor ({
    version,
    major,
    minor,
    patch
  }: {
    version: string
    major: number
    minor: number
    patch: number
  }) {
    this.version = version
    this.major = major
    this.minor = minor
    this.patch = patch
  }

  /**
   * Extracts a semantic version from a dependency version or range.
   * @param version - The version or range to parse.
   * @param shouldIncludePrerelease - Whether to retain a prerelease identifier.
   * @returns The extracted version.
   */
  static of (version: string, shouldIncludePrerelease = false): SemVer {
    const semver = coerce(version, { includePrerelease: shouldIncludePrerelease })

    if (semver === null) {
      throw new Error(`Failed to parse version. version=${version}`)
    }

    return new SemVer({
      version: semver.version,
      major: semver.major,
      minor: semver.minor,
      patch: semver.patch
    })
  }
}
