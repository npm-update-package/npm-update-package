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
  literal(DependencyType.BundledDependencies),
  literal(DependencyType.OptionalDependencies)
])

const defaultedOptions = {
  alignNodeTypes: boolean,
  alignTypes: boolean,
  dependencyTypes: refinement(array(dependencyType), types => types.length > 0),
  draftPr: boolean,
  fetchChangeLogs: boolean,
  labels: array(string),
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
  ]),
  prBodyGithubHost: string
}

const optionalOptions = {
  assignees: array(string),
  assigneesSampleSize: validNumber,
  gitUserEmail: string,
  gitUserName: string,
  ignoreDeps: array(string),
  packageRules: PackageRules,
  prBodyNotes: string,
  reviewers: array(string),
  reviewersSampleSize: validNumber
}

export const configSchema = partial({ ...defaultedOptions, ...optionalOptions })
export type Config = TypeOf<typeof configSchema>

const Options = intersection([
  type({ ...defaultedOptions, token: string }),
  partial(optionalOptions)
])

// eslint-disable-next-line @typescript-eslint/no-redeclare
export type Options = TypeOf<typeof Options>
export const isOptions = Options.is
