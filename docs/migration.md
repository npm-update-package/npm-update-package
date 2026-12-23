**English** | [日本語](migration.ja.md)

# Migration guide

If you skip major versions, read the relevant sections from your current version forward. Use the Node.js requirements of your destination version. You can apply the changes together without installing each intermediate release.

[v7 to v8](#v8) · [v6 to v7](#v7) · [v5 to v6](#v6) · [v4 to v5](#v5) · [v3 to v4](#v4) · [v2 to v3](#v3) · [v1 to v2](#v2) · [v0 to v1](#v1)

<a name="v8"></a>

## Migrating from v7 to v8

### Check Node.js and CI

Run `node --version` in the environment that runs npm-update-package. Use Node.js 22.22.2 or later in the 22.x line, 24.15.0 or later in the 24.x line, or 26.x. Update pinned versions in CI as well as local version files. These requirements apply to the CLI. Your project can still target a different Node.js version.

### Update configuration files and CLI arguments

Check your `npm-update-package.config.*` file, package scripts and CI workflows. Old names are rejected. Keep using `--github-token` for authentication.

| v7 setting | v8 setting | CLI change |
| --- | --- | --- |
| `ignorePackages` | `ignoreDeps` | `--ignore-packages` → `--ignore-deps` |
| `additionalLabels` | `labels` | `--additional-labels` → `--labels` |
| `fetchReleaseNotes` | `fetchChangeLogs` | `--fetch-release-notes` → `--fetch-change-logs` |

- **Ignored dependencies.** `ignoreDeps` matches exact, case-sensitive package names. Split comma- or space-separated names into separate entries. Move globs and regular expressions to [package rules](../README.md#packagerulesenabled) with `enabled: false`. Review pattern matching because globs now ignore case and regular expressions use RE2 syntax. An exact exclusion takes precedence over all rules.
- **Labels.** `labels` replaces the entire list. Include `npm-update-package` explicitly to keep the default label alongside your own. Omit the setting to use just the default label. Use `[]` or pass `--labels` without names to skip labeling.
- **Release links.** Keep the same boolean value. v8.0.0 links to available GitHub releases after the current version through the target version. It excludes the current version and does not fetch `CHANGELOG.md`.

Remove the following settings and their CLI arguments, including any values.

| Setting | CLI flag | Behavior in v8 |
| --- | --- | --- |
| `prTitle`, `commitMessage` | `--pr-title`, `--commit-message` | Titles and commit messages are generated automatically. Review checks that expect a specific prefix such as `chore(deps):`. |
| `fetchInterval` | `--fetch-interval` | The delay between release checks for a package is fixed at one second. |
| `prBodyGithubHost` | `--pr-body-github-host` | Generated GitHub comparison and release links use `redirect.github.com`. |

### Update option values

| v7 `outdatedPrStrategy` | v8 `outdatedPrStrategy` | Effect |
| --- | --- | --- |
| `create` | `keep` | Keep the older PR when creating a new one. |
| `recreate` (default) | `replace` (default) | Close older PRs whose updates are covered by the new PR. |
| `skip` | `skip` | Skip the update when a tracked PR already exists. |

Use the same new values with `--outdated-pr-strategy`. If you relied on the default, no change is needed.

- **Dependency sections.** Remove `bundledDependencies` from `dependencyTypes` or `--dependency-types`. Select at least one of `dependencies`, `devDependencies`, `peerDependencies` and `optionalDependencies`. Omitting the option selects all four. If you used `[]` in v7, explicitly select `dependencies`, `devDependencies` and `optionalDependencies` to keep the previous fallback. This change concerns the updater setting. Leave your package’s bundling metadata intact.
- **Package rules.** Use `*` or `**` only as the sole entry in `matchPackageNames`. To match everything except TypeScript, change `["**", "!typescript"]` to `["!typescript"]`. Leading and trailing whitespace is stripped from `groupName`. Rename groups that previously differed only by surrounding spaces.

### Decide whether to align type definitions

[`alignTypes`](../README.md#aligntypes) defaults to `true`. A runtime dependency and its `@types` package now target a common major and minor version. Their patches can differ. Updates can wait for a matching release. Both packages must use SemVer declarations, be selected for updates and either share a group or have no explicit group.

For `@types/node`, the default source is the lowest Node.js version allowed by the project’s `engines.node`. For example, `>=22` selects 22.0.x. If the field is absent, ordinary updates continue. A range without a lower bound such as `*` triggers a warning and skips only `@types/node`. A matching explicit `allowedVersions` constraint takes precedence. See [`nodeVersionSource`](../README.md#nodeversionsource) to use a different source.

To keep v7’s independent version selection, set `"alignTypes": false` or pass `--align-types false`. To opt out for a single pair, set `alignTypes: false` in a rule matching either package.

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

### Review automation before the first run

- Check open PRs. Tracking uses the generated branch name in the same repository and the metadata in the PR body. Removing a label no longer stops tracking. Review any PRs you retargeted to other base branches before using `replace`.
- If automation reads custom notes or links from PR bodies, handle missing sections. The updater can shorten [descriptions over 50,000 characters](../README.md#fetchchangelogs) while preserving tracking metadata.
- Update scripts that parse the final log summary. Results now appear in a table with one row per package, including members of a group.
- Configure Git identity separately for later workflow steps. `gitUserName` and `gitUserEmail` now apply only to the updater’s commits.
- Check warnings if labels, assignees or reviewers are missing. Failures in these steps no longer stop subsequent updates. Duplicate logins are removed before sampling.

<a name="v7"></a>

## Migrating from v6 to v7

Use Node.js 22.x, 24.x or 26.x to run the CLI. If your workflow still runs on Node.js 20, upgrade the runner or pin `npm-update-package` to `6.1.1` until you can upgrade. For a direct move to v8, check the [v8 minimum versions](#v8).

[Release notes for v7.0.0](https://github.com/npm-update-package/npm-update-package/releases/tag/v7.0.0)

<a name="v6"></a>

## Migrating from v5 to v6

The CLI now uses npm exclusively. Remove `--package-manager` and its value, even if you specified `npm`. Run the CLI in a directory with a readable, writable `package-lock.json`.

If you used Yarn, switch the project and CI to npm before upgrading. Generate a lockfile with `npm install --package-lock-only`, review and commit it, then verify the project with `npm ci` and your tests. A Yarn lockfile alone is insufficient. If the project must stay on Yarn, stay on v5.

Review `--dependency-types` if you limit updates to certain sections. v6 applies that selection when writing updates as well as when checking for them.

[Release notes for v6.0.0](https://github.com/npm-update-package/npm-update-package/releases/tag/v6.0.0)

<a name="v5"></a>

## Migrating from v4 to v5

No CLI option changes are required. The package still declares Node.js `>=20`, but CI now tests Node.js 22, 24 and 26. Prefer a tested version. Changes to installation scripts and publishing apply to contributors working from the source repository.

[Release notes for v5.0.0](https://github.com/npm-update-package/npm-update-package/releases/tag/v5.0.0)

<a name="v4"></a>

## Migrating from v3 to v4

Upgrade to Node.js 20 or later. Rename `--fetch-sleep-time` to `--fetch-interval` and keep the value in milliseconds. For example, `--fetch-sleep-time 2000` becomes `--fetch-interval 2000`. If upgrading directly to v8, remove the flag and its value.

The package moved to ES modules. Invoke the `npm-update-package` command instead of relying on internal JavaScript file paths.

[Release notes for v4.0.0](https://github.com/npm-update-package/npm-update-package/releases/tag/v4.0.0)

<a name="v3"></a>

## Migrating from v2 to v3

Upgrade local and CI environments from Node.js 16 to Node.js 18 or later. No CLI argument changes are required.

[Release notes for v3.0.0](https://github.com/npm-update-package/npm-update-package/releases/tag/v3.0.0)

<a name="v2"></a>

## Migrating from v1 to v2

Upgrade local and CI environments from Node.js 14 to Node.js 16 or later. No CLI argument changes are required.

[Release notes for v2.0.0](https://github.com/npm-update-package/npm-update-package/releases/tag/v2.0.0)

<a name="v1"></a>

## Migrating from v0 to v1

Use [v1.0.1](https://github.com/npm-update-package/npm-update-package/releases/tag/v1.0.1) as the starting point for v1. It is the earliest v1 release available on npm. The CLI command and Node.js requirement (`>=14`) are unchanged from v0.59.0.

If a script calls `dist/src/bin.js` directly, switch to the `npm-update-package` command. The entry point moved to `dist/src/bin/npm-update-package.js`.

[Compare v0.59.0 and v1.0.1](https://github.com/npm-update-package/npm-update-package/compare/v0.59.0...v1.0.1)
