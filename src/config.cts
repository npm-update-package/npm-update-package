// Provide a CommonJS declaration entry for projects using TypeScript's Node16 module mode.
export type { Config } from './options/Options.js' with { 'resolution-mode': 'import' }
