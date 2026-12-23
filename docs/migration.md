**English** | [日本語](migration.ja.md)

# Migration guide

If you skip major versions, read the relevant sections from your current version forward. Use the Node.js requirements of your destination version. You can apply the changes together without installing each intermediate release.

<a name="v8"></a>

## Migrating from v7 to v8

### Check Node.js and CI

Run `node --version` in the environment that runs npm-update-package. Use Node.js 22.22.2 or later in the 22.x line, 24.15.0 or later in the 24.x line, or 26.x. Update pinned versions in CI as well as local version files. These requirements apply to the CLI. Your project can still target a different Node.js version.

### Update configuration files and CLI arguments

Check your `npm-update-package.config.*` file, package scripts and CI workflows. Old names are rejected. Keep using `--github-token` for authentication.

| v7 setting | v8 setting | v7 CLI flag | v8 CLI flag |
| --- | --- | --- | --- |
| `ignorePackages` | `ignoreDeps` | `--ignore-packages` | `--ignore-deps` |
| `fetchReleaseNotes` | `fetchChangeLogs` | `--fetch-release-notes` | `--fetch-change-logs` |

- **Ignored dependencies.** `ignoreDeps` matches exact, case-sensitive package names. Split comma- or space-separated names into separate entries. Move globs and regular expressions to [package rules](../README.md#packagerulesenabled) with `enabled: false`. Review pattern matching because globs now ignore case and regular expressions use RE2 syntax. An exact exclusion takes precedence over all rules.
- **Release links.** Keep the same boolean value. v8.0.0 links to available GitHub releases after the current version through the target version. It excludes the current version and does not fetch `CHANGELOG.md`.

Remove the following settings and their CLI arguments, including any values.

| Setting | CLI flag | Behavior in v8 |
| --- | --- | --- |
| `additionalLabels` | `--additional-labels` | The option to append labels to the default was removed. Use the new `labels` option to specify the full list. |
| `prTitle` | `--pr-title` | PR titles are generated automatically. Review any PR title checks that require a specific prefix. |
| `commitMessage` | `--commit-message` | Commit messages are generated automatically. Review any commit message checks that require a prefix such as `chore(deps):`. |
| `fetchInterval` | `--fetch-interval` | The delay between release checks for a package is fixed at one second. |
| `prBodyGithubHost` | `--pr-body-github-host` | Generated GitHub comparison and release links use `redirect.github.com`. |

#### Choose labels for pull requests

In v7, `additionalLabels` added labels alongside the default `npm-update-package` label. In v8, `labels` (`--labels`) specifies the full list.

- To preserve the behavior of `"additionalLabels": ["dependencies"]`, use `"labels": ["npm-update-package", "dependencies"]`.
- Omit `labels` to keep only the default label.
- To skip labeling, set `"labels": []` or pass `--labels` without any names.

### Update option values

| v7 `outdatedPrStrategy` | v8 `outdatedPrStrategy` | Effect |
| --- | --- | --- |
| `create` | `keep` | Keep the older PR when creating a new one. |
| `recreate` (default) | `replace` (default) | Close older PRs whose updates are covered by the new PR. |
| `skip` | `skip` | Skip the update when a tracked PR already exists. |

Use the same new values with `--outdated-pr-strategy`. If you relied on the default, no change is needed.

- **Dependency sections.** Remove `bundledDependencies` from `dependencyTypes` or `--dependency-types`. Select at least one of `dependencies`, `devDependencies`, `peerDependencies` and `optionalDependencies`. Omitting the option selects all four. If you used `[]` in v7, explicitly select `dependencies`, `devDependencies` and `optionalDependencies` to keep the previous fallback. This change concerns the updater setting. Leave your package’s bundling metadata intact.
- **Package rules.** Use `*` or `**` only as the sole entry in `matchPackageNames`. To match everything except TypeScript, change `["**", "!typescript"]` to `["!typescript"]`. Leading and trailing whitespace is stripped from `groupName`. Rename groups that previously differed only by surrounding spaces.

### Make exceptions to package rules

A later rule can make an exception to a broader rule. For example, after disabling updates for `@types/*` with `enabled: false`, set `enabled: true` for `@types/node` to allow just that package. Rules cannot re-enable a package listed in `ignoreDeps`.

Omitting `groupName` or `allowedVersions` preserves its earlier value. Set either field to `null` to clear it. This example groups `@example/*` under SDK and limits updates to v2, then exempts `@example/cli` from both settings.

```json
{
  "packageRules": [
    { "matchPackageNames": ["@example/*"], "groupName": "SDK", "allowedVersions": "^2" },
    { "matchPackageNames": ["@example/cli"], "groupName": null, "allowedVersions": null }
  ]
}
```

### Decide whether to align type definitions

[`alignTypes`](../README.md#aligntypes) defaults to `true`. A runtime dependency and its `@types` package now target a common major and minor version. Their patches can differ. Updates can wait for a matching release. Both packages must use SemVer declarations, be selected for updates and either share a group or have no explicit group. If neither has a group, the updater groups them under the runtime package name. If updating one package is enough to align the pair, the PR changes only that package.

For `@types/node`, the default source is the lowest Node.js version allowed by the project’s `engines.node`. For example, `>=22` selects 22.0.x. If the field is absent, ordinary updates continue. A range without a lower bound such as `*` triggers a warning and skips only `@types/node`. A matching explicit `allowedVersions` constraint takes precedence.

[`nodeVersionSource`](../README.md#nodeversionsource) accepts `engines` (default), `volta`, `nvmrc` and `node-version`. For example, with `--node-version-source nvmrc`, a `.nvmrc` containing `22` selects 22.x, while `22.12.0` selects 22.12.x. Clearing an earlier constraint with `allowedVersions: null` restores the selected source when alignment is enabled.

To keep v7’s independent version selection, set `"alignTypes": false` or pass `--align-types false`. To opt out for a single pair, set `alignTypes: false` in a rule matching either package. You can also disable alignment globally and enable it for selected pairs with `alignTypes: true`. The last rule that sets `alignTypes` and matches either name controls the pair.

### Example migration

This example keeps the default label, excludes an exact name and a package scope, and preserves independent type updates. If you already have package rules, merge the exclusion into the list and check the order. The last matching rule that specifies `enabled` wins.

**v7** — `npm-update-package.config.json`

```json
{
  "ignorePackages": ["typescript", "@example/*"],
  "additionalLabels": ["dependencies"],
  "fetchReleaseNotes": false,
  "outdatedPrStrategy": "recreate",
  "fetchInterval": 1000
}
```

**v8** — `npm-update-package.config.json`

```json
{
  "ignoreDeps": ["typescript"],
  "packageRules": [
    { "matchPackageNames": ["@example/*"], "enabled": false }
  ],
  "labels": ["npm-update-package", "dependencies"],
  "fetchChangeLogs": false,
  "outdatedPrStrategy": "replace",
  "alignTypes": false
}
```

The equivalent v8 command for a project without a configuration file is shown below. Running it can push branches and open or replace PRs.

```sh
npx npm-update-package@8 \
  --github-token "$GITHUB_TOKEN" \
  --ignore-deps typescript \
  --package-rules '[{"matchPackageNames":["@example/*"],"enabled":false}]' \
  --labels npm-update-package dependencies \
  --fetch-change-logs false \
  --outdated-pr-strategy replace \
  --align-types false
```

### Check which versions the updater selects

- If the latest release is too recent for npm’s `min-release-age`, the updater selects the highest eligible update. With `min-release-age=7` and 1.0.0 installed, it can skip 1.1.0 published yesterday and select 1.0.1 published 15 days ago.
- When a version constraint or type alignment selects a release, the PR reports the exact target while `package.json` keeps its wildcard format. For example, updating 6.3.x to 6.8.6 writes `6.8.x` to `package.json`.

### Review automation before the first run

- If you parse PR titles or commit messages, expect only the target major for a single major update, as in `Update dependency react to v19`. Grouped updates use the group name and can omit the version when targets differ.
- Check open PRs. Tracking uses the generated branch name in the same repository and the metadata in the PR body. Removing a label no longer stops tracking. If automation edits PR descriptions, preserve the metadata below the GitHub Important alert. Review any PRs you retargeted to other base branches before using `replace`.
- If automation reads custom notes or links from PR bodies, handle missing sections. The updater can shorten [descriptions over 50,000 characters](../README.md#fetchchangelogs) while preserving tracking metadata.
- Update scripts that parse the final log summary. Results now appear in a table with one row per package, including members of a group.
- Configure Git identity separately for later workflow steps. `gitUserName` and `gitUserEmail` now apply only to the updater’s commits.
- Check warnings if labels, assignees or reviewers are missing. Failures in these steps no longer stop subsequent updates. Later runs do not retry these steps on existing PRs, so apply missing changes manually if needed. Duplicate logins are removed before sampling.

<a name="v7"></a>

## Migrating from v6 to v7

Use Node.js 22.x, 24.x or 26.x to run the CLI. If your workflow still runs on Node.js 20, upgrade the runner or pin `npm-update-package` to `6.1.1` until you can upgrade. For a direct move to v8, check the [v8 minimum versions](#v8).

v7 uses `semver.diff` to classify updates. The CLI skips updates that do not classify as `major`, `minor` or `patch`.

[Release notes for v7.0.0](https://github.com/npm-update-package/npm-update-package/releases/tag/v7.0.0)

<a name="v6"></a>

## Migrating from v5 to v6

The CLI now uses npm exclusively. Remove `--package-manager` and its value from scripts and CI workflows, even if you specified `npm`. Run the CLI in a directory with a readable, writable `package-lock.json`.

If you used Yarn, switch the project and CI to npm before upgrading. Generate a lockfile with `npm install --package-lock-only`, review and commit it, then verify the project with `npm ci` and your tests. A Yarn lockfile alone is insufficient. If the project must stay on Yarn, stay on v5.

Review `--dependency-types` if you limit updates to certain sections. v6 applies that selection both when checking for updates and when writing them to `package.json`.

[Release notes for v6.0.0](https://github.com/npm-update-package/npm-update-package/releases/tag/v6.0.0)

<a name="v5"></a>

## Migrating from v4 to v5

No CLI option changes are required. The package still declares Node.js `>=20`, but CI now tests Node.js 22, 24 and 26. Prefer a tested version. Changes to installation scripts and publishing apply to contributors working from the source repository. v5 collected the instructions in [CONTRIBUTING](https://github.com/npm-update-package/npm-update-package/blob/v5.0.0/CONTRIBUTING.md) and added a [Japanese README](https://github.com/npm-update-package/npm-update-package/blob/v5.0.0/README.ja.md).

[Release notes for v5.0.0](https://github.com/npm-update-package/npm-update-package/releases/tag/v5.0.0)

<a name="v4"></a>

## Migrating from v3 to v4

Use Node.js 20 or later to run the CLI locally and in CI. v4 added Node.js 22 to the CI test matrix. In scripts and CI workflows, replace `--fetch-sleep-time` with `--fetch-interval` and keep the value in milliseconds. For example, `--fetch-sleep-time 2000` becomes `--fetch-interval 2000`. If upgrading directly to v8, remove the flag and its value.

The package moved to ES modules. Invoke the `npm-update-package` command instead of relying on internal JavaScript file paths.

[Release notes for v4.0.0](https://github.com/npm-update-package/npm-update-package/releases/tag/v4.0.0)

<a name="v3"></a>

## Migrating from v2 to v3

Use Node.js 18 or later to run the CLI locally and in CI. No CLI argument changes are required.

[Release notes for v3.0.0](https://github.com/npm-update-package/npm-update-package/releases/tag/v3.0.0)

<a name="v2"></a>

## Migrating from v1 to v2

Use Node.js 16 or later to run the CLI locally and in CI. v2 added Node.js 20 to the CI test matrix. No CLI argument changes are required.

[Release notes for v2.0.0](https://github.com/npm-update-package/npm-update-package/releases/tag/v2.0.0)

<a name="v1"></a>

## Migrating from v0 to v1

v1.0.0 was unpublished from npm, so v1.0.1 is the earliest v1 release you can install from npm. The CLI command and Node.js requirement (`>=14`) are unchanged from v0.59.0.

If a script calls `dist/src/bin.js` directly, switch to the `npm-update-package` command. The entry point moved to `dist/src/bin/npm-update-package.js`.

[Release notes for v1.0.1](https://github.com/npm-update-package/npm-update-package/releases/tag/v1.0.1)
