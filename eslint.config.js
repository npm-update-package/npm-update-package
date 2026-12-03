import { munieru } from '@munierujp/eslint-config'
import { globalIgnores } from 'eslint/config'
import lodash from 'eslint-plugin-lodash'
import nativeAlternative from 'eslint-plugin-you-dont-need-lodash-underscore'

export default [
  globalIgnores(['dist/']),
  ...munieru({ ts: true }),
  {
    files: ['**/*.{js,mjs,cjs,ts,mts,cts}'],
    plugins: { lodash, 'you-dont-need-lodash-underscore': nativeAlternative },
    rules: {
      ...lodash.configs.recommended.rules,
      ...nativeAlternative.configs.compatible.rules,
      'lodash/prefer-is-nil': 'off',
      'lodash/prefer-lodash-chain': 'off',
      'lodash/prefer-lodash-method': 'off',
      'lodash/prefer-lodash-typecheck': 'off'
    }
  },
  {
    files: ['**/*.{js,mjs,cjs,ts,mts,cts}'],
    rules: {
      'no-console': 'error'
    }
  }
]
