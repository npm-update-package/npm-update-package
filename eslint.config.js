import { munieru } from '@munierujp/eslint-config'
import { defineConfig, globalIgnores } from 'eslint/config'
import { lodash } from 'eslint-config-lodash'

export default defineConfig([
  globalIgnores(['dist/']),
  ...munieru({ ts: true }),
  {
    files: ['**/*.{js,mjs,cjs,ts,mts,cts}'],
    extends: [lodash],
    rules: {
      'no-console': 'error'
    }
  }
])
