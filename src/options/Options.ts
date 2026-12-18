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
  'engines.node': true,
  'volta.node': true,
  '.nvmrc': true,
  '.node-version': true
})

const defaultedOptions = {
  alignNodeTypes: boolean,
  alignTypes: boolean,
  dependencyTypes: array(union([
    literal(DependencyType.Dependencies),
    literal(DependencyType.DevDependencies),
    literal(DependencyType.PeerDependencies),
    literal(DependencyType.BundledDependencies),
    literal(DependencyType.OptionalDependencies)
  ])),
  draftPr: boolean,
  fetchInterval: validNumber,
  fetchReleaseNotes: boolean,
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
    literal(OutdatedPullRequestStrategy.Create),
    literal(OutdatedPullRequestStrategy.Recreate),
    literal(OutdatedPullRequestStrategy.Skip)
  ]),
  prBodyGithubHost: string
}

const optionalOptions = {
  additionalLabels: array(string),
  assignees: array(string),
  assigneesSampleSize: validNumber,
  gitUserEmail: string,
  gitUserName: string,
  ignorePackages: array(string),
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
