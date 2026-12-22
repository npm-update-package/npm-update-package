**English** | [日本語](README.ja.md)

[![npm version](https://img.shields.io/npm/v/npm-update-package)](https://www.npmjs.com/package/npm-update-package)
[![build](https://github.com/npm-update-package/npm-update-package/actions/workflows/build.yml/badge.svg)](https://github.com/npm-update-package/npm-update-package/actions/workflows/build.yml)
[![eslint](https://github.com/npm-update-package/npm-update-package/actions/workflows/eslint.yml/badge.svg)](https://github.com/npm-update-package/npm-update-package/actions/workflows/eslint.yml)
[![secretlint](https://github.com/npm-update-package/npm-update-package/actions/workflows/secretlint.yml/badge.svg)](https://github.com/npm-update-package/npm-update-package/actions/workflows/secretlint.yml)
[![lockfile-lint](https://github.com/npm-update-package/npm-update-package/actions/workflows/lockfile-lint.yml/badge.svg)](https://github.com/npm-update-package/npm-update-package/actions/workflows/lockfile-lint.yml)
[![actionlint](https://github.com/npm-update-package/npm-update-package/actions/workflows/actionlint.yml/badge.svg)](https://github.com/npm-update-package/npm-update-package/actions/workflows/actionlint.yml)
[![test](https://github.com/npm-update-package/npm-update-package/actions/workflows/test.yml/badge.svg)](https://github.com/npm-update-package/npm-update-package/actions/workflows/test.yml)
[![npm-update-package](https://github.com/npm-update-package/npm-update-package/actions/workflows/npm-update-package.yml/badge.svg)](https://github.com/npm-update-package/npm-update-package/actions/workflows/npm-update-package.yml)
[![Codecov coverage](https://codecov.io/gh/npm-update-package/npm-update-package/branch/master/graph/badge.svg)](https://app.codecov.io/gh/npm-update-package/npm-update-package/branch/master)

# npm-update-package

🔄 CLI tool for creating pull requests to update npm packages

## 🔖 Table of Contents

<!-- START doctoc generated TOC please keep comment here to allow auto update -->
<!-- DON'T EDIT THIS SECTION, INSTEAD RE-RUN doctoc TO UPDATE -->

- [✅ Requirements](#-requirements)
- [🌐 Supported platforms](#-supported-platforms)
- [📖 Usage](#-usage)
  - [PR titles and commit messages](#pr-titles-and-commit-messages)
- [📄 Configuration file](#-configuration-file)
  - [Configuration examples](#configuration-examples)
- [⚙️ Configuration options](#-configuration-options)
  - [`alignTypes`](#aligntypes)
  - [`assignees`](#assignees)
  - [`assigneesSampleSize`](#assigneessamplesize)
  - [`dependencyTypes`](#dependencytypes)
  - [`draftPr`](#draftpr)
  - [`fetchChangeLogs`](#fetchchangelogs)
  - [`gitUserEmail`](#gituseremail)
  - [`gitUserName`](#gitusername)
  - [`ignoreDeps`](#ignoredeps)
  - [`labels`](#labels)
  - [`logLevel`](#loglevel)
  - [`nodeVersionSource`](#nodeversionsource)
  - [`outdatedPrStrategy`](#outdatedprstrategy)
  - [`packageRules`](#packagerules)
    - [`packageRules.matchPackageNames`](#packagerulesmatchpackagenames)
    - [`packageRules.enabled`](#packagerulesenabled)
    - [`packageRules.alignTypes`](#packagerulesaligntypes)
    - [`packageRules.allowedVersions`](#packagerulesallowedversions)
    - [`packageRules.groupName`](#packagerulesgroupname)
  - [`prBodyGithubHost`](#prbodygithubhost)
  - [`prBodyNotes`](#prbodynotes)
  - [`reviewers`](#reviewers)
  - [`reviewersSampleSize`](#reviewerssamplesize)
- [🔑 GitHub token](#-github-token)
  - [`--github-token`](#--github-token)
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

- Node.js 22 (22.22.2 or later), 24 (24.15.0 or later), or 26 (tested in CI)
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

If the latest release is too recent for npm's `min-release-age` setting, npm-update-package selects the highest eligible update. If no update qualifies, the dependency stays unchanged.

For example, with `min-release-age=7` in `.npmrc` and `1.0.0` installed, npm-update-package selects `1.0.1` (published 15 days ago) and writes it to `package.json` even if `1.1.0` was published yesterday.

### PR titles and commit messages

A single update uses the package name, even in a group. Major updates show the target major number. Other updates show the full version.

Multiple updates use the group name. If every update is a major upgrade to the same major, the message shows that major number. Otherwise, it includes a version only when all targets match exactly.

| Updates | PR title and commit message |
| --- | --- |
| Only `react` from 19.2.1 to 19.2.2 | `Update dependency react to v19.2.2` |
| Only `react` from 18.3.1 to 19.2.0 | `Update dependency react to v19` |
| React group from 18.x to 19.2.0 and 19.2.1 | `Update React to v19` |
| React group from 19.1.0 to 19.2.0 for all packages | `Update React to v19.2.0` |
| React group from 19.1.0 to 19.2.0 and 19.2.1 | `Update React` |
| React group from 18.x to 19.2.0 and 20.0.0 | `Update React` |

## 📄 Configuration file

Place an `npm-update-package.config` file next to the `package.json` that you want to update and run the CLI from that directory. Use one configuration file in any of the following formats.

| Format | Extensions |
|---|---|
| TypeScript | `.ts`, `.mts`, `.cts` |
| JavaScript | `.js`, `.mjs`, `.cjs` |
| JSON | `.json` |
| JSONC | `.jsonc` |
| JSON5 | `.json5` |
| YAML | `.yaml`, `.yml` |
| TOML | `.toml` |

See [Configuration options](#-configuration-options) for each key and its accepted values. The CLI uses explicitly supplied arguments first, then values from the file, then its defaults. An explicit CLI array replaces the array from the file. Pass the [GitHub token](#--github-token) with `--github-token`.

### Configuration examples

Install `npm-update-package` as a dev dependency for editor completion with the TypeScript examples.

**`npm-update-package.config.ts` or `npm-update-package.config.mts`**

```ts
import type { Config } from 'npm-update-package'

const config: Config = {
  logLevel: 'info',
  // Keep the example package at its current version.
  ignoreDeps: ['@npm-update-package/example']
}

export default config
```

**`npm-update-package.config.cts`**

```ts
import type { Config } from 'npm-update-package'

const config: Config = {
  logLevel: 'info',
  // Keep the example package at its current version.
  ignoreDeps: ['@npm-update-package/example']
}

export = config
```

**`npm-update-package.config.js` or `npm-update-package.config.mjs`**

The `.js` filename uses this syntax when `package.json` has `"type": "module"`.

```js
export default {
  logLevel: 'info',
  // Keep the example package at its current version.
  ignoreDeps: ['@npm-update-package/example']
}
```

**`npm-update-package.config.cjs`**

In a CommonJS project, you can also save this example as `npm-update-package.config.js`.

```js
module.exports = {
  logLevel: 'info',
  // Keep the example package at its current version.
  ignoreDeps: ['@npm-update-package/example']
}
```

**`npm-update-package.config.json`**

```json
{
  "logLevel": "info",
  "ignoreDeps": ["@npm-update-package/example"]
}
```

**`npm-update-package.config.jsonc`**

```jsonc
{
  "logLevel": "info",
  // Keep the example package at its current version.
  "ignoreDeps": ["@npm-update-package/example"]
}
```

**`npm-update-package.config.json5`**

```json5
{
  logLevel: 'info',
  // Keep the example package at its current version.
  ignoreDeps: ['@npm-update-package/example'],
}
```

**`npm-update-package.config.yaml` or `npm-update-package.config.yml`**

```yaml
logLevel: info
# Keep the example package at its current version.
ignoreDeps:
  - '@npm-update-package/example'
```

**`npm-update-package.config.toml`**

```toml
logLevel = "info"
# Keep the example package at its current version.
ignoreDeps = ["@npm-update-package/example"]
```

<a name="options"></a>

## ⚙️ Configuration options

Use the keys below in your configuration file. Where a CLI flag is listed, it normally overrides the corresponding value for one run.

The configuration file examples use `npm-update-package.config.json`.

Once a pull request is open, the updater applies [labels](#labels), sets [assignees](#assignees), and requests reviews from [reviewers](#reviewers) independently. If a step fails, it logs a warning and continues. The PR still counts as created, so `replace` can close older PRs and the updater continues with the remaining packages. Later runs do not retry these steps on an existing PR.

<a name="--align-types"></a>

### `alignTypes`

Align type definitions with their runtime versions. For `@types/node`, the updater uses the project’s Node.js version.

Keep the major and minor versions of directly declared npm dependencies and their DefinitelyTyped packages aligned. For example, `foo` pairs with `@types/foo`, and `@scope/foo` pairs with `@types/scope__foo`. Both packages must be selected for updates and use SemVer declarations.

|Name|Value|
|---|---|
|CLI flag|`--align-types`|
|Type|boolean|
|Default|`true`|

The updater selects the newest major and minor that both packages can use and picks patch versions independently. It waits for a matching release before proposing an update to a new minor series. If the pair can stay aligned by updating only one package, the pull request changes only that package. The existing version constraints and release eligibility checks still apply.

The updater aligns a pair only when both packages have the same `groupName` or neither has one. If neither has one, the runtime package name is the default group name.

If only one package has a group or the names differ, the updater logs the reason and checks each package independently, even when `alignTypes` is explicitly enabled. For example, grouping `@types/*` under `types` leaves `express` outside that group. To keep `express` and `@types/express` aligned, assign both to the same group.

**Version range for `@types/node`**

The updater defaults to the lowest version allowed by `engines.node` in `package.json`. Choose a different source with [`nodeVersionSource`](#nodeversionsource).

|Node.js version|Allowed versions of `@types/node`|
|---|---|
|`22.23.5`, `v22.23.5`, or `22.23`|`~22.23.0`|
|`^22.12.3 \|\| ^24.0.0` in `engines.node`|`~22.12.0`|
|`22`, `22.x`, `>=22`, `>=22.0.0`, or `22.x \|\| 24.x` in `engines.node`|`~22.0.0`|
|`22` from another source such as `.nvmrc`|`^22.0.0`|

For example, `>=22` and `>=22.0.0` both support Node.js 22.0.0. Keeping `@types/node` on 22.0.x reduces the risk of using APIs introduced in later minor releases.

An explicit matching `packageRules.allowedVersions` takes precedence. If no eligible release matches, the updater waits for a matching release and never downgrades the locked version.

If Renovate manages both Node.js and `@types/node`, exclude `@types/node` from npm-update-package with [`ignoreDeps`](#ignoredeps). Other type packages still follow `alignTypes`.

```json
{
  "ignoreDeps": ["@types/node"]
}
```

To disable type alignment for all packages, use this configuration.

```json
{
  "alignTypes": false
}
```

Example using the CLI

```sh
npx npm-update-package \
  --github-token <github-token> \
  --align-types false
```

<a name="--assignees"></a>

### `assignees`

User names to assign to pull request.

|Name|Value|
|---|---|
|CLI flag|`--assignees`|
|type|string[]|
|required|❌|

Example using the configuration file

```json
{
  "assignees": ["alice", "bob"]
}
```

Example using the CLI

```sh
npx npm-update-package \
  --github-token <github-token> \
  --assignees alice bob
```

<a name="--assignees-sample-size"></a>

### `assigneesSampleSize`

Number of assignees to select at random. Before sampling, the updater strips one leading `@` from each login and removes empty strings and exact duplicates. Logins are case-sensitive. If you omit the sample size, it selects all remaining logins in order of first appearance.

|Name|Value|
|---|---|
|CLI flag|`--assignees-sample-size`|
|type|number|
|required|❌|

Example using the configuration file

```json
{
  "assignees": ["alice", "bob"],
  "assigneesSampleSize": 1
}
```

Example using the CLI

```sh
npx npm-update-package \
  --github-token <github-token> \
  --assignees alice bob \
  --assignees-sample-size 1
```

<a name="--dependency-types"></a>

### `dependencyTypes`

Dependency types to be updated.

|Name|Value|
|---|---|
|CLI flag|`--dependency-types`|
|type|string[]|
|required|❌|
|default|`dependencies`, `devDependencies`, `peerDependencies`, `optionalDependencies`|

Specify at least one dependency type. An empty array (`[]`) is invalid. Omit `dependencyTypes` to check and update all four types.

Allowed values:

|Value|Description|
|---|---|
|`dependencies`|dependencies|
|`devDependencies`|devDependencies|
|`peerDependencies`|peerDependencies|
|`optionalDependencies`|optionalDependencies|


Example using the configuration file

```json
{
  "dependencyTypes": ["dependencies", "devDependencies"]
}
```

Example using the CLI

```sh
npx npm-update-package \
  --github-token <github-token> \
  --dependency-types dependencies devDependencies
```

<a name="--draft-pr"></a>

### `draftPr`

Whether to create pull request as draft.

|Name|Value|
|---|---|
|CLI flag|`--draft-pr`|
|type|boolean|
|required|❌|
|default|`false`|

Example using the configuration file

```json
{
  "draftPr": true
}
```

Example using the CLI

```sh
npx npm-update-package \
  --github-token <github-token> \
  --draft-pr true
```

<a name="--fetch-change-logs"></a>

### `fetchChangeLogs`

Include change history in the pull request. For each dependency on GitHub, the updater reads `CHANGELOG.md` from the root of the repository’s default branch once. It checks published versions after the current version through the target version. Only when a version has no matching entry does it look for a GitHub release to link to.

The updater recognizes Markdown headings that start with a version, such as `## 1.2.3`, `## v1.2.3`, or `## [1.2.3] - 2026-01-01`. The Release notes section groups Markdown excerpts and source links by version in a collapsible section for each package. It skips unreleased entries and continues creating the pull request if the file is missing or no section matches. Set `fetchChangeLogs` to `false` to skip both lookups.

The updater limits the complete pull request body to 50,000 characters. When necessary, it replaces excerpts with links, starting with patch releases, then minor releases, then intermediate major releases. It gives `0.x.0` releases the same priority as major releases and keeps the target version’s excerpt longest. The same rule applies to every package in a group.

If individual links still take up too much space, the updater combines them by source for each package. It can then omit diff links, release links and custom notes, in that order, and simplify the update table. A notice marks shortened descriptions. The updater always preserves the tracking metadata and footer.

|Name|Value|
|---|---|
|CLI flag|`--fetch-change-logs`|
|type|boolean|
|required|❌|
|default|`true`|

Example using the configuration file

```json
{
  "fetchChangeLogs": false
}
```

Example using the CLI

```sh
npx npm-update-package \
  --github-token <github-token> \
  --fetch-change-logs false
```

<a name="--git-user-email"></a>

### `gitUserEmail`

Sets `user.email` for update commits only. If omitted, Git uses its usual email. The repository configuration stays unchanged.

|Name|Value|
|---|---|
|CLI flag|`--git-user-email`|
|type|string|
|required|❌|

Example using the configuration file

```json
{
  "gitUserEmail": "alice@example.com"
}
```

Example using the CLI

```sh
npx npm-update-package \
  --github-token <github-token> \
  --git-user-email alice@example.com
```

<a name="--git-user-name"></a>

### `gitUserName`

Sets `user.name` for update commits only. If omitted, Git uses its usual name. The repository configuration stays unchanged.

|Name|Value|
|---|---|
|CLI flag|`--git-user-name`|
|type|string|
|required|❌|

Example using the configuration file

```json
{
  "gitUserName": "alice"
}
```

Example using the CLI

```sh
npx npm-update-package \
  --github-token <github-token> \
  --git-user-name alice
```

<a name="--ignore-deps"></a>

### `ignoreDeps`

Exclude exact, case-sensitive package names. The default is `[]`. To exclude packages with globs or regular expressions, use [`packageRules.enabled`](#packagerulesenabled).

|Name|Value|
|---|---|
|CLI flag|`--ignore-deps`|
|type|string[]|
|required|❌|

Example using the configuration file

```json
{
  "ignoreDeps": ["@types/jest", "jest"]
}
```

Example using the CLI

```sh
npx npm-update-package \
  --github-token <github-token> \
  --ignore-deps @types/jest jest
```

<a name="--labels"></a>

### `labels`

Labels to add to new pull requests. The list replaces the default. To keep `npm-update-package` alongside other labels, include it in the list. nup creates this label if it is missing and included in the list.

If checking or creating the label fails, nup logs a warning and still tries to apply the configured labels after opening each pull request.

To skip labeling, set `"labels": []` or pass `--labels` without any names.

|Name|Value|
|---|---|
|CLI flag|`--labels`|
|type|string[]|
|required|❌|
|default|`["npm-update-package"]`|

Example using the configuration file

```json
{
  "labels": ["bot", "dependencies"]
}
```

Example using the CLI

```sh
npx npm-update-package \
  --github-token <github-token> \
  --labels bot dependencies
```

<a name="--log-level"></a>

### `logLevel`

Log level to show.

|Name|Value|
|---|---|
|CLI flag|`--log-level`|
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

Example using the configuration file

```json
{
  "logLevel": "debug"
}
```

Example using the CLI

```sh
npx npm-update-package \
  --github-token <github-token> \
  --log-level debug
```

<a name="--node-version-source"></a>

### `nodeVersionSource`

Choose where to read the Node.js version when [alignment](#aligntypes) is enabled for `@types/node`. The CLI option is `--node-version-source`.

|Value|Source|
|---|---|
|`engines` (default)|Lowest version allowed by `engines.node` in `package.json`|
|`volta`|`volta.node` in `package.json`|
|`nvmrc`|The project's `.nvmrc` file|
|`node-version`|The project's `.node-version` file|

The updater reads only the selected source. If the file or field is missing, updates proceed as usual. Unsupported values such as `lts/*` and ranges without a lower bound such as `*` or `<24` trigger a warning and skip only `@types/node`.

Example using the configuration file

```json
{
  "nodeVersionSource": "nvmrc"
}
```

Example using the CLI

```sh
npx npm-update-package \
  --github-token "$GITHUB_TOKEN" \
  --node-version-source nvmrc
```

<a name="--outdated-pr-strategy"></a>

### `outdatedPrStrategy`

What to do when outdated pull requests exist.

|Name|Value|
|---|---|
|CLI flag|`--outdated-pr-strategy`|
|type|string|
|required|❌|
|default|`replace`|

Allowed values:

|Value|Description|
|---|---|
|`keep`|Open a new pull request and keep older ones open.|
|`replace`|Replace older pull requests with a new one.|
|`skip`|Wait while a pull request for the dependency is open.|

The updater identifies open pull requests by their branch and the metadata in the PR body. The source branch must belong to the same repository and match the generated name for the dependency or group, including any hash suffix. Changing or removing labels does not affect tracking. Forks and pull requests with missing or invalid metadata are ignored.

Each proposed version uses a branch such as `npm-update-package/jsdom-31.1.0`. All three strategies skip an update when an open pull request already targets that exact version. If the branch name is occupied by a different update, the updater tries a name with a hash suffix.

With `replace`, npm-update-package opens the replacement before closing the older pull requests for that dependency. If the replacement cannot be opened, the older pull requests stay open.

With `skip`, a later run can propose a new update after the existing pull request has been merged or closed.

Example using the configuration file

```json
{
  "outdatedPrStrategy": "keep"
}
```

Example using the CLI

```sh
npx npm-update-package \
  --github-token <github-token> \
  --outdated-pr-strategy keep
```

<a name="--package-rules"></a>

### `packageRules`

Control updates, type alignment, version constraints, and pull request grouping for specific packages.

|Item|Value|
|---|---|
|CLI option|`--package-rules`|
|Type|Array of package rules|
|Required|❌|

Each rule requires `matchPackageNames` and at least one of `enabled`, `alignTypes`, `allowedVersions`, or `groupName`.

|Key|Type|Purpose|
|---|---|---|
|[`matchPackageNames`](#packagerulesmatchpackagenames)|Non-empty array of strings|Selects the packages the rule applies to.|
|[`enabled`](#packagerulesenabled)|boolean|Enables or disables updates for matching packages.|
|[`alignTypes`](#packagerulesaligntypes)|boolean|Controls whether type definitions follow their runtime versions.|
|[`allowedVersions`](#packagerulesallowedversions)|String / `null`|Limits the versions those packages can update to.|
|[`groupName`](#packagerulesgroupname)|Non-empty string / `null`|Names the pull request group for those packages.|

When several rules match a package, the last rule that sets `allowedVersions` supplies its version constraint. The last rule that sets `groupName` supplies its group.

The updater selects the highest stable version that is newer than the current version and satisfies `allowedVersions`. It skips releases marked as deprecated in npm. If npm has a positive `min-release-age` configured, it also skips releases that are too recent.

Packages in `ignoreDeps` are skipped, as are packages with no eligible update. Updates that would lower the locked version are skipped. The generated lockfile uses the selected version and `package.json` keeps the usual range format.

Here is an example configuration file.

```json
{
  "packageRules": [
    {
      "matchPackageNames": ["jest", "@jest/types"],
      "allowedVersions": "^30",
      "groupName": "Jest"
    },
    {
      "matchPackageNames": ["typescript"],
      "allowedVersions": ">=5.4.0 <5.5.0"
    },
    {
      "matchPackageNames": ["@typescript-eslint/eslint-plugin", "@typescript-eslint/parser"],
      "groupName": "TypeScript ESLint"
    }
  ]
}
```

The first rule groups Jest and its types and limits both to version 30. The TypeScript rule only limits versions. The TypeScript ESLint rule only groups updates.

The `--package-rules` flag is optional. If supplied, pass a JSON array of rules. CLI rules are appended after the configuration file rules. For example, this flag changes the TypeScript constraint from the file to an exact version for one run.

```sh
npx npm-update-package \
  --github-token <github-token> \
  --package-rules='[{"matchPackageNames":["typescript"],"allowedVersions":"5.4.5"}]'
```

#### `packageRules.matchPackageNames`

|Syntax|Example|Matches|
|---|---|---|
|Exact name|`["typescript"]`|The package named `typescript`.|
|Glob|`["@types/*"]`|Packages in the `@types` scope.|
|Regular expression|`["/^eslint-(plugin\|config)-/"]`|Names beginning with `eslint-plugin-` or `eslint-config-`.|
|Exclusion|`["@types/*", "!@types/node"]`|Packages in the `@types` scope except `@types/node`.|
|All packages|`["*"]`|Every package. Use `*` or `**` by itself.|

Exact names and globs are case-insensitive. Use RE2 syntax and write `/pattern/` for case-sensitive matching or `/pattern/i` for case-insensitive matching. Prefix a name, glob, or regular expression with `!` to exclude matches. A name matches the rule if it matches any inclusion and none of the exclusions. With only exclusions, the rule applies to every package except the excluded names.

#### `packageRules.enabled`

Updates are enabled by default. The last matching rule that sets `enabled` wins. An exact exclusion in `ignoreDeps` always takes precedence. This example disables updates for all `@types` packages except `@types/node`.

```json
{
  "packageRules": [
    { "matchPackageNames": ["@types/*"], "enabled": false },
    { "matchPackageNames": ["@types/node"], "enabled": true }
  ]
}
```

#### `packageRules.alignTypes`

The last rule that sets `alignTypes` and matches either name controls the entire pair, including scoped pairs such as `@scope/foo` and `@types/scope__foo`. Otherwise the pair inherits the top-level [`alignTypes`](#aligntypes) setting. You can disable alignment globally and set it to `true` for selected pairs. Dependency section selection and `ignoreDeps` still apply.

For `@types/node`, the last rule that matches that name and sets `alignTypes` wins. This example disables alignment only for `@types/node`.

```json
{
  "packageRules": [
    { "matchPackageNames": ["@types/node"], "alignTypes": false }
  ]
}
```

This rule matches only `express`, but it disables alignment for both `express` and `@types/express`. The updater selects each version independently and opens separate pull requests when both packages have updates.

```json
{
  "packageRules": [
    { "matchPackageNames": ["express"], "alignTypes": false }
  ]
}
```

To select versions independently and keep both updates in one pull request, list both packages in the same rule and set `groupName`.

```json
{
  "packageRules": [
    {
      "matchPackageNames": ["express", "@types/express"],
      "alignTypes": false,
      "groupName": "Express"
    }
  ]
}
```

#### `packageRules.allowedVersions`

Set `allowedVersions` to `null` to clear an earlier constraint. Omitting it keeps the previous setting. For `@types/node`, `null` restores automatic alignment when enabled, while `"*"` remains an explicit constraint.

|Syntax|Example|Allows|
|---|---|---|
|Exact version|`"5.4.5"`|Only version `5.4.5`.|
|SemVer range|`">=5.4.0 <5.5.0"`|Versions from `5.4.0` up to, but excluding, `5.5.0`.|
|SemVer range|`"^22.0.0"`|Compatible updates within major version `22`.|
|Regular expression|`"/^5[.]4[.]/"`|Versions starting with `5.4.`.|
|Negated regular expression|`"!/^5[.]5[.]/"`|Versions outside the `5.5.x` series.|

#### `packageRules.groupName`

Set `groupName` to `null` to clear an earlier group for matching packages. Omitting it keeps the previous setting. Automatic grouping by [`alignTypes`](#aligntypes) applies when neither package has a group after all rules are applied.

Leading and trailing whitespace is removed from group names. Names containing only whitespace are invalid.

Packages with available updates and the same `groupName` share one commit and pull request. The branch keeps its group name even when only one package changes. The default branch name is based on the group name, such as `npm-update-package/grouped-npm-dependencies`. If that name is already in use, the updater appends a hash of the selected updates.

With the `skip` strategy, an existing update pull request for any candidate skips the entire group. With `replace`, the updater closes existing pull requests whose packages are all covered by the new pull request.

<a name="--pr-body-github-host"></a>

### `prBodyGithubHost`

GitHub host of pull request body.

|Name|Value|
|---|---|
|CLI flag|`--pr-body-github-host`|
|type|string|
|required|❌|
|default|`togithub.com`|

Example using the configuration file

```json
{
  "prBodyGithubHost": "github.example"
}
```

Example using the CLI

```sh
npx npm-update-package \
  --github-token <github-token> \
  --pr-body-github-host "github.example"
```

<a name="--pr-body-notes"></a>

### `prBodyNotes`

Additional notes for Pull request body.

|Name|Value|
|---|---|
|CLI flag|`--pr-body-notes`|
|type|string|
|required|❌|

Example using the configuration file

```json
{
  "prBodyNotes": "**:warning: Please see diff and release notes before merging.**"
}
```

Example using the CLI

```sh
npx npm-update-package \
  --github-token <github-token> \
  --pr-body-notes "**:warning: Please see diff and release notes before merging.**"
```

<a name="--reviewers"></a>

### `reviewers`

User names to request reviews.

|Name|Value|
|---|---|
|CLI flag|`--reviewers`|
|type|string[]|
|required|❌|

Example using the configuration file

```json
{
  "reviewers": ["alice", "bob"]
}
```

Example using the CLI

```sh
npx npm-update-package \
  --github-token <github-token> \
  --reviewers alice bob
```

<a name="--reviewers-sample-size"></a>

### `reviewersSampleSize`

Number of reviewers to select at random. Before sampling, the updater strips one leading `@` from each login and removes empty strings and exact duplicates. Logins are case-sensitive. If you omit the sample size, it selects all remaining logins in order of first appearance.

|Name|Value|
|---|---|
|CLI flag|`--reviewers-sample-size`|
|type|number|
|required|❌|

Example using the configuration file

```json
{
  "reviewers": ["alice", "bob"],
  "reviewersSampleSize": 1
}
```

Example using the CLI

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

### `--github-token`

Pass the token with `--github-token <github-token>`.

|Name|Value|
|---|---|
|type|string|
|required|✅|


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
