import { defaultLabel } from '../github/label/defaultLabel.js'
import { LogLevel } from '../logger/LogLevel.js'
import { OutdatedPullRequestStrategy } from '../outdated-package-processor/OutdatedPullRequestStrategy.js'
import { DependencyType } from '../package-json/DependencyType.js'
import type { CLIOption } from './CLIOption.js'
import { nodeVersionSource } from './Options.js'
import { OptionType } from './OptionType.js'

export const cliOptions: CLIOption[] = [
  {
    name: 'align-node-types',
    description: 'Match @types/node to the Node.js version selected by --node-version-source',
    type: OptionType.Boolean,
    required: false,
    default: false
  },
  {
    name: 'align-types',
    description: 'Match the major and minor versions of packages and their @types dependencies',
    type: OptionType.Boolean,
    required: false,
    default: true
  },
  {
    name: 'assignees',
    description: 'User names to assign to pull request',
    type: OptionType.StringArray,
    required: false
  },
  {
    name: 'assignees-sample-size',
    description: 'How many members to be assigned to assignees',
    type: OptionType.Number,
    required: false
  },
  {
    name: 'dependency-types',
    description: 'Dependency types to be updated',
    type: OptionType.StringArray,
    required: false,
    choices: [
      DependencyType.Dependencies,
      DependencyType.DevDependencies,
      DependencyType.PeerDependencies,
      DependencyType.BundledDependencies,
      DependencyType.OptionalDependencies
    ],
    default: [
      DependencyType.Dependencies,
      DependencyType.DevDependencies,
      DependencyType.PeerDependencies,
      DependencyType.BundledDependencies,
      DependencyType.OptionalDependencies
    ]
  },
  {
    name: 'draft-pr',
    description: 'Whether to create pull request as draft',
    type: OptionType.Boolean,
    required: false,
    default: false
  },
  {
    name: 'fetch-interval',
    description: 'Sleep time between fetching (ms)',
    type: OptionType.Number,
    required: false,
    default: 1000
  },
  {
    name: 'fetch-change-logs',
    description: 'Include CHANGELOG.md excerpts or, if missing, GitHub release links in pull requests',
    type: OptionType.Boolean,
    required: false,
    default: true
  },
  {
    name: 'git-user-email',
    description: 'Git user email',
    type: OptionType.String,
    required: false
  },
  {
    name: 'git-user-name',
    description: 'Git user name',
    type: OptionType.String,
    required: false
  },
  {
    name: 'token',
    description: 'GitHub token',
    type: OptionType.String,
    required: true
  },
  {
    name: 'ignore-deps',
    description: 'Dependency names, globs, or regular expressions to ignore',
    type: OptionType.StringArray,
    required: false
  },
  {
    name: 'labels',
    description: 'Labels for update pull requests. Pass --labels without names to skip labeling',
    type: OptionType.StringArray,
    required: false,
    default: [defaultLabel.name]
  },
  {
    name: 'log-level',
    description: 'Log level to show',
    type: OptionType.String,
    required: false,
    choices: [
      LogLevel.Off,
      LogLevel.Fatal,
      LogLevel.Error,
      LogLevel.Warn,
      LogLevel.Info,
      LogLevel.Debug,
      LogLevel.Trace
    ],
    default: LogLevel.Info
  },
  {
    name: 'node-version-source',
    description: 'Read the Node.js version for @types/node updates from this source',
    type: OptionType.String,
    required: false,
    choices: Object.keys(nodeVersionSource.keys),
    default: 'engines'
  },
  {
    name: 'outdated-pr-strategy',
    description: 'What to do when outdated pull requests exist',
    type: OptionType.String,
    required: false,
    choices: [
      OutdatedPullRequestStrategy.Create,
      OutdatedPullRequestStrategy.Recreate,
      OutdatedPullRequestStrategy.Skip
    ],
    default: OutdatedPullRequestStrategy.Recreate
  },
  {
    name: 'package-rules',
    description: 'JSON array of package rules',
    type: OptionType.Json,
    required: false
  },
  {
    name: 'pr-body-github-host',
    description: 'GitHub host of pull request body',
    type: OptionType.String,
    required: false,
    default: 'togithub.com'
  },
  {
    name: 'pr-body-notes',
    description: 'Additional notes for Pull request body',
    type: OptionType.String,
    required: false
  },
  {
    name: 'reviewers',
    description: 'User names to request reviews',
    type: OptionType.StringArray,
    required: false
  },
  {
    name: 'reviewers-sample-size',
    description: 'How many members to be assigned to reviewers',
    type: OptionType.Number,
    required: false
  }
]
