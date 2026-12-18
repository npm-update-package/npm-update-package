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
      // Stay on 22.x until update detection is verified with 23.x (#2487).
      matchPackageNames: ['npm-check-updates'],
      allowedVersions: '^22.0.0'
    }
  ]
}

export default config
