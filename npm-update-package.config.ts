import type { Config } from './src/options/Options.js'

const config: Config = {
  gitUserName: 'npm-update-package[bot]',
  gitUserEmail: '97396142+npm-update-package[bot]@users.noreply.github.com',
  alignNodeTypes: true,
  packageRules: [
    {
      // Stay on 21.x until release age handling is verified with 22.x (#2486).
      matchPackageNames: ['npm-check-updates'],
      allowedVersions: '^21.0.0'
    }
  ]
}

export default config
