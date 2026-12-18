import type { Config } from './src/options/Options.js'

const config: Config = {
  gitUserName: 'npm-update-package[bot]',
  gitUserEmail: '97396142+npm-update-package[bot]@users.noreply.github.com',
  alignNodeTypes: true,
  packageRules: [
    {
      // Update detection tests fail with npm-check-updates 21 and 22.
      matchPackageNames: ['npm-check-updates'],
      allowedVersions: '^20.0.0'
    }
  ]
}

export default config
