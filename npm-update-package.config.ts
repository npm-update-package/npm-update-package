import type { Config } from './src/options/Options.js'

const config: Config = {
  gitUserName: 'npm-update-package[bot]',
  gitUserEmail: '97396142+npm-update-package[bot]@users.noreply.github.com',
  packageRules: [
    {
      // Use the types for the oldest supported Node.js major.
      matchPackageNames: ['@types/node'],
      allowedVersions: '^22.0.0'
    },
    {
      // Version 21 raises the Node.js 22 minimum to 22.12.0.
      matchPackageNames: ['npm-check-updates'],
      allowedVersions: '^20.0.0'
    },
    {
      // Version 15 raises the Node.js minimum to 22.12.0.
      matchPackageNames: ['commander'],
      allowedVersions: '<15'
    },
    {
      // jsdom 27.1 raises the Node.js 22 minimum to 22.12.0.
      // Keep both the runtime and its types below the affected major.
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
