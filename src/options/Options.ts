import {
  array,
  boolean,
  intersection,
  keyof,
  literal,
  number,
  partial,
  refinement,
  string,
  type,
  union,
  type TypeOf
} from 'io-ts'
import { LogLevel } from '../logger/LogLevel.js'
import { OutdatedPullRequestStrategy } from '../outdated-package-processor/OutdatedPullRequestStrategy.js'
import { DependencyType } from '../package-json/DependencyType.js'
import { PackageRules } from './PackageRules.js'

const validNumber = refinement(number, value => !Number.isNaN(value))

export const nodeVersionSource = keyof({
  engines: true,
  volta: true,
  nvmrc: true,
  'node-version': true
})

const dependencyType = union([
  literal(DependencyType.Dependencies),
  literal(DependencyType.DevDependencies),
  literal(DependencyType.PeerDependencies),
  literal(DependencyType.OptionalDependencies)
])

const defaultedOptions = {
  alignTypes: boolean,
  dependencyTypes: refinement(array(dependencyType), types => types.length > 0),
  draftPr: boolean,
  fetchChangeLogs: boolean,
  labels: array(refinement(string, label => label.trim().length > 0)),
  logLevel: union([
    literal(LogLevel.Off),
    literal(LogLevel.Fatal),
    literal(LogLevel.Error),
    literal(LogLevel.Warn),
    literal(LogLevel.Info),
    literal(LogLevel.Debug),
    literal(LogLevel.Trace)
  ]),
  nodeVersionSource,
  outdatedPrStrategy: union([
    literal(OutdatedPullRequestStrategy.Keep),
    literal(OutdatedPullRequestStrategy.Replace),
    literal(OutdatedPullRequestStrategy.Skip)
  ])
}

const ignoredDependency = refinement(string, value => value.trim().length > 0)

/**
 * Reports the position of an invalid entry when option validation fails.
 * @param value - The supplied list of dependency names.
 * @param option - The configuration key or CLI flag.
 */
export const validateIgnoreDeps = (value: unknown, option: 'ignoreDeps' | '--ignore-deps'): void => {
  if (!Array.isArray(value)) return
  const index = value.findIndex(name => !ignoredDependency.is(name))
  if (index !== -1) {
    throw new Error(`Invalid ${option}[${index}]. Expected a non-empty package name.`)
  }
}

const optionalOptions = {
  assignees: array(string),
  assigneesSampleSize: validNumber,
  gitUserEmail: string,
  gitUserName: string,
  ignoreDeps: array(ignoredDependency),
  packageRules: PackageRules,
  prBodyNotes: string,
  reviewers: array(string),
  reviewersSampleSize: validNumber
}

export const configSchema = partial({ ...defaultedOptions, ...optionalOptions })
export type Config = TypeOf<typeof configSchema>

const Options = intersection([
  type({ ...defaultedOptions, githubToken: string }),
  partial(optionalOptions)
])

// eslint-disable-next-line @typescript-eslint/no-redeclare
export type Options = TypeOf<typeof Options>
export const isOptions = Options.is
