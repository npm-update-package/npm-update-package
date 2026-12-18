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
      // Stay on 21.x until release age handling is verified with 22.x (#2486).
      matchPackageNames: ['npm-check-updates'],
      allowedVersions: '^21.0.0'
    }
  ]
}

export default config
