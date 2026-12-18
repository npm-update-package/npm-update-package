import { readFileSync } from 'node:fs'
import { SemVer } from 'semver'
import type { Config } from './src/options/Options.js'

const nodeVersion = new SemVer(readFileSync(new URL('.nvmrc', import.meta.url), 'utf8').trim())

const config: Config = {
  gitUserName: 'npm-update-package[bot]',
  gitUserEmail: '97396142+npm-update-package[bot]@users.noreply.github.com',
  packageRules: [
    {
      matchPackageNames: ['@types/node'],
      allowedVersions: `~${nodeVersion.major}.${nodeVersion.minor}.0`
    },
    {
      // Update detection tests fail with npm-check-updates 21 and 22.
      matchPackageNames: ['npm-check-updates'],
      allowedVersions: '^20.0.0'
    },
    {
      // jsdom 30 requires Node.js 22.22.2+ on 22.x and 24.15.0+ on 24.x.
      // TODO [engine:node@>=22.22.2]: Review the jsdom and @types/jsdom caps together.
      matchPackageNames: ['jsdom', '@types/jsdom'],
      allowedVersions: '<30',
      groupName: 'jsdom'
    },
    {
      matchPackageNames: ['lodash', '@types/lodash'],
      groupName: 'lodash'
    },
    {
      matchPackageNames: ['parse-github-url', '@types/parse-github-url'],
      groupName: 'parse-github-url'
    },
    {
      matchPackageNames: ['picomatch', '@types/picomatch'],
      groupName: 'picomatch'
    },
    {
      matchPackageNames: ['semver', '@types/semver'],
      groupName: 'semver'
    }
  ]
}

export default config
