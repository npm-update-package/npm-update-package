**English** | [日本語](README.ja.md)

[![npm version](https://badge.fury.io/js/npm-update-package.svg)](https://badge.fury.io/js/npm-update-package)
[![build](https://github.com/npm-update-package/npm-update-package/actions/workflows/build.yml/badge.svg)](https://github.com/npm-update-package/npm-update-package/actions/workflows/build.yml)
[![lint](https://github.com/npm-update-package/npm-update-package/actions/workflows/lint.yml/badge.svg)](https://github.com/npm-update-package/npm-update-package/actions/workflows/lint.yml)
[![test](https://github.com/npm-update-package/npm-update-package/actions/workflows/test.yml/badge.svg)](https://github.com/npm-update-package/npm-update-package/actions/workflows/test.yml)
[![Codecov coverage](https://codecov.io/gh/npm-update-package/npm-update-package/branch/master/graph/badge.svg)](https://app.codecov.io/gh/npm-update-package/npm-update-package/branch/master)

# npm-update-package

🔄 CLI tool for creating pull requests to update npm packages

## 🔖 Table of Contents

<!-- START doctoc generated TOC please keep comment here to allow auto update -->
<!-- DON'T EDIT THIS SECTION, INSTEAD RE-RUN doctoc TO UPDATE -->

- [✅ Requirements](#-requirements)
- [🌐 Supported platforms](#-supported-platforms)
- [📖 Usage](#-usage)
- [📄 Configuration file](#-configuration-file)
  - [Configuration examples](#configuration-examples)
- [⚙️ Options](#-options)
  - [`--additional-labels`](#--additional-labels)
  - [`--assignees`](#--assignees)
  - [`--assignees-sample-size`](#--assignees-sample-size)
  - [`--commit-message`](#--commit-message)
  - [`--dependency-types`](#--dependency-types)
  - [`--draft-pr`](#--draft-pr)
  - [`--fetch-interval`](#--fetch-interval)
  - [`--fetch-release-notes`](#--fetch-release-notes)
  - [`--git-user-email`](#--git-user-email)
  - [`--git-user-name`](#--git-user-name)
  - [`--github-token`](#--github-token)
  - [`--ignore-packages`](#--ignore-packages)
  - [`--log-level`](#--log-level)
  - [`--outdated-pr-strategy`](#--outdated-pr-strategy)
  - [`--pr-body-github-host`](#--pr-body-github-host)
  - [`--pr-body-notes`](#--pr-body-notes)
  - [`--pr-title`](#--pr-title)
  - [`--reviewers`](#--reviewers)
  - [`--reviewers-sample-size`](#--reviewers-sample-size)
- [🔑 GitHub token](#-github-token)
- [🤖 How to run on GitHub Actions](#-how-to-run-on-github-actions)
  - [Use token of GitHub Actions](#use-token-of-github-actions)
  - [Use token of GitHub App](#use-token-of-github-app)
  - [Use Personal access token](#use-personal-access-token)
- [🙋 FAQ](#-faq)
  - [What is the purpose of npm-update-package?](#what-is-the-purpose-of-npm-update-package)
  - [What should I do if conflicts occurred in the pull request?](#what-should-i-do-if-conflicts-occurred-in-the-pull-request)
- [🧑‍💻 Contributing](#-contributing)

<!-- END doctoc generated TOC please keep comment here to allow auto update -->

## ✅ Requirements

- Node.js 22, 24, or 26 (tested in CI)
- npm
- `package-lock.json` in the working directory
- Git

## 🌐 Supported platforms

- GitHub
- GitHub Enterprise

## 📖 Usage

The simplest use of npm-update-package is just run the following command:

```sh
npx npm-update-package --github-token <github-token>
```

Alternatively, you can use a specific version as follows:

```sh
npx npm-update-package@4 --github-token <github-token>
```

## 📄 Configuration file

Place an `npm-update-package.config` file next to the `package.json` that you want to update and run the CLI from that directory. Use one configuration file with any of these extensions.

| Format | Extensions |
|---|---|
| TypeScript | `.ts`, `.mts`, `.cts` |
| JavaScript | `.js`, `.mjs`, `.cjs` |
| JSON | `.json` |
| JSONC | `.jsonc` |
| JSON5 | `.json5` |
| YAML | `.yaml`, `.yml` |
| TOML | `.toml` |

See [Options](#-options) for each configuration key, its CLI flag, and the accepted values. The CLI uses explicitly supplied arguments first, then values from the file, then its defaults. An explicit CLI array replaces the array from the file. Pass the GitHub token with `--github-token`.

### Configuration examples

Install `npm-update-package` as a dev dependency for editor completion with the TypeScript examples.

**`npm-update-package.config.ts` or `npm-update-package.config.mts`**

```ts
import type { Config } from 'npm-update-package'

const config: Config = {
  logLevel: 'info',
  ignorePackages: ['@npm-update-package/example']
}

export default config
```

**`npm-update-package.config.cts`**

```ts
import type { Config } from 'npm-update-package'

const config: Config = {
  logLevel: 'info',
  ignorePackages: ['@npm-update-package/example']
}

export = config
```

**`npm-update-package.config.js` or `npm-update-package.config.mjs`**

The `.js` filename uses this syntax when `package.json` has `"type": "module"`.

```js
export default {
  logLevel: 'info',
  ignorePackages: ['@npm-update-package/example']
}
```

**`npm-update-package.config.cjs`**

In a CommonJS project, you can also save this example as `npm-update-package.config.js`.

```js
module.exports = {
  logLevel: 'info',
  ignorePackages: ['@npm-update-package/example']
}
```

**`npm-update-package.config.json`**

```json
{
  "logLevel": "info",
  "ignorePackages": ["@npm-update-package/example"]
}
```

**`npm-update-package.config.jsonc`**

```jsonc
{
  "logLevel": "info",
  // Keep the example package at its current version.
  "ignorePackages": ["@npm-update-package/example"],
}
```

**`npm-update-package.config.json5`**

```json5
{
  logLevel: 'info',
  ignorePackages: ['@npm-update-package/example'],
}
```

**`npm-update-package.config.yaml` or `npm-update-package.config.yml`**

```yaml
logLevel: info
ignorePackages:
  - '@npm-update-package/example'
```

**`npm-update-package.config.toml`**

```toml
logLevel = "info"
ignorePackages = ["@npm-update-package/example"]
```

## ⚙️ Options

Each option lists its CLI flag and the corresponding configuration file key where available.

Some options can embed variables like `{{packageName}}`(HTML-escaped) or `{{{packageName}}}`(not HTML-escaped).

### `--additional-labels`

Labels other than `npm-update-package` to add to pull request.

|Name|Value|
|---|---|
|Configuration key|`additionalLabels`|
|type|string[]|
|required|❌|

Example:

```sh
npx npm-update-package \
  --github-token <github-token> \
  --additional-labels bot dependencies
```

### `--assignees`

User names to assign to pull request.

|Name|Value|
|---|---|
|Configuration key|`assignees`|
|type|string[]|
|required|❌|

Example:

```sh
npx npm-update-package \
  --github-token <github-token> \
  --assignees alice bob
```

### `--assignees-sample-size`

How many members to be assigned to assignees.

|Name|Value|
|---|---|
|Configuration key|`assigneesSampleSize`|
|type|number|
|required|❌|

Example:

```sh
npx npm-update-package \
  --github-token <github-token> \
  --assignees alice bob \
  --assignees-sample-size 1
```

### `--commit-message`

Commit message template.

|Name|Value|
|---|---|
|Configuration key|`commitMessage`|
|type|string|
|required|❌|
|default|`chore(deps): {{{level}}} update {{{packageName}}} to v{{{newVersion}}}`|

Available variables:

|Variable|Description|
|---|---|
|`currentVersion`|Current package version|
|`newVersion`|New package version|
|`packageName`|Package name|
|`level`|Semver level (`major`/`minor`/`patch`)|
|`dependencyType`|Dependency type (`dependencies`/`devDependencies`/`peerDependencies`/`bundledDependencies`/`optionalDependencies`)|

Example:

```sh
npx npm-update-package \
  --github-token <github-token> \
  --commit-message "chore({{{dependencyType}}}): {{{level}}} update {{{packageName}}} from {{{currentVersion}}} to v{{{newVersion}}}"
```

### `--dependency-types`

Dependency types to be updated.

|Name|Value|
|---|---|
|Configuration key|`dependencyTypes`|
|type|string[]|
|required|❌|
|default|`dependencies`, `devDependencies`, `peerDependencies`, `bundledDependencies`, `optionalDependencies`|

Allowed values:

|Value|Description|
|---|---|
|`dependencies`|dependencies|
|`devDependencies`|devDependencies|
|`peerDependencies`|peerDependencies|
|`bundledDependencies`|bundledDependencies|
|`optionalDependencies`|optionalDependencies|


Example:

```sh
npx npm-update-package \
  --github-token <github-token> \
  --dependency-types dependencies devDependencies
```

### `--draft-pr`

Whether to create pull request as draft.

|Name|Value|
|---|---|
|Configuration key|`draftPr`|
|type|boolean|
|required|❌|
|default|`false`|

Example:

```sh
npx npm-update-package \
  --github-token <github-token> \
  --draft-pr true
```

### `--fetch-interval`

Sleep time between fetching (ms).

|Name|Value|
|---|---|
|Configuration key|`fetchInterval`|
|type|number|
|required|❌|
|default|`1000`|

Example:

```sh
npx npm-update-package \
  --github-token <github-token> \
  --fetch-interval 2000
```

### `--fetch-release-notes`

Whether to fetch release notes.

|Name|Value|
|---|---|
|Configuration key|`fetchReleaseNotes`|
|type|boolean|
|required|❌|
|default|`true`|

Example:

```sh
npx npm-update-package \
  --github-token <github-token> \
  --fetch-release-notes false
```

### `--git-user-email`

Git user email.

|Name|Value|
|---|---|
|Configuration key|`gitUserEmail`|
|type|string|
|required|❌|

Example:

```sh
npx npm-update-package \
  --github-token <github-token> \
  --git-user-email alice@example.com
```

### `--git-user-name`

Git user name.

|Name|Value|
|---|---|
|Configuration key|`gitUserName`|
|type|string|
|required|❌|

Example:

```sh
npx npm-update-package \
  --github-token <github-token> \
  --git-user-name alice
```

### `--github-token`

[GitHub token](#-github-token).

|Name|Value|
|---|---|
|Configuration key|CLI only|
|type|string|
|required|✅|

### `--ignore-packages`

Package names to ignore.

|Name|Value|
|---|---|
|Configuration key|`ignorePackages`|
|type|string[]|
|required|❌|

Example:

```sh
npx npm-update-package \
  --github-token <github-token> \
  --ignore-packages @types/jest jest
```

### `--log-level`

Log level to show.

|Name|Value|
|---|---|
|Configuration key|`logLevel`|
|type|string|
|required|❌|
|default|`info`|

Allowed values:

|Value|Description|
|---|---|
|`off`|Do not output any logs.|
|`fatal`|Output fatal logs.|
|`error`|Output fatal/error logs.|
|`warn`|Output fatal/error/warn logs.|
|`info`|Output fatal/error/warn/info logs.|
|`debug`|Output fatal/error/warn/info/debug logs.|
|`trace`|Output fatal/error/warn/info/debug/trace logs.|

Example:

```sh
npx npm-update-package \
  --github-token <github-token> \
  --log-level debug
```

### `--outdated-pr-strategy`

What to do when outdated pull requests exist.

|Name|Value|
|---|---|
|Configuration key|`outdatedPrStrategy`|
|type|string|
|required|❌|
|default|`recreate`|

Allowed values:

|Value|Description|
|---|---|
|`create`|Create new pull request.|
|`recreate`|Close outdated pull requests and create new pull request.|
|`skip`|Skip creating pull request.|

Example:

```sh
npx npm-update-package \
  --github-token <github-token> \
  --outdated-pr-strategy create
```

### `--pr-body-github-host`

GitHub host of pull request body.

|Name|Value|
|---|---|
|Configuration key|`prBodyGithubHost`|
|type|string|
|required|❌|
|default|`togithub.com`|

Example:

```sh
npx npm-update-package \
  --github-token <github-token> \
  --pr-body-github-host "github.example"
```

### `--pr-body-notes`

Additional notes for Pull request body.

|Name|Value|
|---|---|
|Configuration key|`prBodyNotes`|
|type|string|
|required|❌|

Example:

```sh
npx npm-update-package \
  --github-token <github-token> \
  --pr-body-notes "**:warning: Please see diff and release notes before merging.**"
```

### `--pr-title`

Pull request title template.

|Name|Value|
|---|---|
|Configuration key|`prTitle`|
|type|string|
|required|❌|
|default|`chore(deps): {{{level}}} update {{{packageName}}} to v{{{newVersion}}}`|

Available variables:

|Variable|Description|
|---|---|
|`currentVersion`|Current package version|
|`newVersion`|New package version|
|`packageName`|Package name|
|`level`|Semver level (`major`/`minor`/`patch`)|
|`dependencyType`|Dependency type (`dependencies`/`devDependencies`/`peerDependencies`/`bundledDependencies`/`optionalDependencies`)|

Example:

```sh
npx npm-update-package \
  --github-token <github-token> \
  --pr-title "chore({{{dependencyType}}}): {{{level}}} update {{{packageName}}} from {{{currentVersion}}} to v{{{newVersion}}}"
```

### `--reviewers`

User names to request reviews.

|Name|Value|
|---|---|
|Configuration key|`reviewers`|
|type|string[]|
|required|❌|

Example:

```sh
npx npm-update-package \
  --github-token <github-token> \
  --reviewers alice bob
```

### `--reviewers-sample-size`

How many members to be assigned to reviewers.

|Name|Value|
|---|---|
|Configuration key|`reviewersSampleSize`|
|type|number|
|required|❌|

Example:

```sh
npx npm-update-package \
  --github-token <github-token> \
  --reviewers alice bob \
  --reviewers-sample-size 1
```

## 🔑 GitHub token

GitHub token is required to run npm-update-package.  
Available tokens and permissions required for each token are as follows.

- [GitHub Actions](https://docs.github.com/en/actions/security-guides/automatic-token-authentication)
- [GitHub App](https://docs.github.com/en/developers/apps/building-github-apps/authenticating-with-github-apps) (recommended)
  - Contents: Read & write
  - Metadata: Read-only
  - Pull requests: Read & write
- [Personal access token](https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/creating-a-personal-access-token)
  - repo

Features of each token are as follows.

||GitHub Actions|GitHub App|Personal access token|
|---|---|---|---|
|Owner of token|GitHub|organization or user|user|
|Author of pull requests|`github-actions`|app|user|
|Trigger other actions|-|✓|✓|

We recommend using GitHub App for the following reasons.

- When you use the token of GitHub Actions, the job will not trigger other actions.
- Personal access token relies on personal account.
- When you use the Personal access token, the author of pull requests will be the user who issued the token.

## 🤖 How to run on GitHub Actions

### Use token of GitHub Actions

```yaml
name: npm-update-package
on:
  schedule:
    - cron: '0 0 * * *'
jobs:
  npm-update-package:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v2
      - uses: actions/setup-node@v2
      - run: |
          npx npm-update-package \
            --github-token $GITHUB_TOKEN \
            --git-user-name $GIT_USER_NAME \
            --git-user-email $GIT_USER_EMAIL
        env:
          GIT_USER_EMAIL: 41898282+github-actions[bot]@users.noreply.github.com
          GIT_USER_NAME: github-actions[bot]
          GITHUB_TOKEN: ${{ secrets.GITHUB_TOKEN }}
```

### Use token of GitHub App

```yaml
name: npm-update-package
on:
  schedule:
    - cron: '0 0 * * *'
jobs:
  npm-update-package:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v2
      - uses: actions/setup-node@v2
      - name: Generate token
        id: generate_token
        uses: tibdex/github-app-token@v1
        with:
          app_id: ${{ secrets.APP_ID }}
          private_key: ${{ secrets.PRIVATE_KEY }}
      - run: |
          npx npm-update-package \
            --github-token $GITHUB_TOKEN \
            --git-user-name $GIT_USER_NAME \
            --git-user-email $GIT_USER_EMAIL
        env:
          # TODO: Replace with your GitHub App's email
          GIT_USER_EMAIL: 97396142+npm-update-package[bot]@users.noreply.github.com
          # TODO: Replace with your GitHub App's user name
          GIT_USER_NAME: npm-update-package[bot]
          GITHUB_TOKEN: ${{ steps.generate_token.outputs.token }}
```

### Use Personal access token

```yaml
name: npm-update-package
on:
  schedule:
    - cron: '0 0 * * *'
jobs:
  npm-update-package:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v2
      - uses: actions/setup-node@v2
      - run: |
          npx npm-update-package \
            --github-token $GITHUB_TOKEN \
            --git-user-name $GIT_USER_NAME \
            --git-user-email $GIT_USER_EMAIL
        env:
          # TODO: Replace with your email
          GIT_USER_EMAIL: 97961304+npm-update-package-bot@users.noreply.github.com
          # TODO: Replace with your name
          GIT_USER_NAME: npm-update-package-bot
          GITHUB_TOKEN: ${{ secrets.PERSONAL_ACCESS_TOKEN }}
```

## 🙋 FAQ

### What is the purpose of npm-update-package?

npm-update-package can be used in environments where Renovate cannot be used for some reason.

### What should I do if conflicts occurred in the pull request?

If you have difficulty resolving it manually, close the pull request and run npm-update-package again.

<a name="-contributing"></a>

## 🧑‍💻 Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) for development, architecture, and release information.
