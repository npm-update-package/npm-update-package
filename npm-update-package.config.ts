import { readFileSync } from 'node:fs'
import { SemVer } from 'semver'
import type { Config } from './src/options/Options.js'

const nodeVersion = new SemVer(readFileSync(new URL('.nvmrc', import.meta.url), 'utf8').trim())

const config: Config = {
  gitUserName: 'npm-update-package[bot]',
  gitUserEmail: '97396142+npm-update-package[bot]@users.noreply.github.com',
  packageRules: [
    {
      // Match the major and minor of the Node.js version used by the update workflow.
      // TODO [engine:node@>=24.0.0]: Check that .nvmrc tracks the new minimum supported major.
      matchPackageNames: ['@types/node'],
      allowedVersions: `~${nodeVersion.major}.${nodeVersion.minor}.0`
    },
    {
      // Version 21 raises the Node.js 22 minimum to 22.12.0.
      // TODO [engine:node@>=22.12.0]: Review the npm-check-updates cap against all supported Node.js versions.
      matchPackageNames: ['npm-check-updates'],
      allowedVersions: '^20.0.0'
    },
    {
      // Version 15 raises the Node.js minimum to 22.12.0.
      // TODO [engine:node@>=22.12.0]: Allow Commander 15 after verifying the upgrade.
      matchPackageNames: ['commander'],
      allowedVersions: '<15'
    },
    {
      // jsdom 27.1 raises the Node.js 22 minimum to 22.12.0.
      // Keep both the runtime and its types below the affected major.
      // TODO [engine:node@>=22.12.0]: Review the jsdom and @types/jsdom caps together.
      matchPackageNames: ['jsdom', '@types/jsdom'],
      allowedVersions: '<27',
      groupName: 'jsdom'
    },
    {
      matchPackageNames: ['lodash', '@types/lodash'],
      groupName: 'Lodash'
    },
    {
      matchPackageNames: ['mustache', '@types/mustache'],
      groupName: 'Mustache'
    },
    {
      matchPackageNames: ['parse-github-url', '@types/parse-github-url'],
      groupName: 'parse-github-url'
    },
    {
      matchPackageNames: ['picomatch', '@types/picomatch'],
      groupName: 'Picomatch'
    },
    {
      matchPackageNames: ['semver', '@types/semver'],
      groupName: 'SemVer'
    }
  ]
}

export default config
