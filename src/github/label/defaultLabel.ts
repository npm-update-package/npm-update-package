import type { LabelOptions } from './creator/ensureLabel.js'

/** Repository label created automatically when selected for update pull requests. */
export const defaultLabel = {
  name: 'npm-update-package',
  description: 'Created by npm-update-package',
  color: 'A00F21'
} as const satisfies LabelOptions
