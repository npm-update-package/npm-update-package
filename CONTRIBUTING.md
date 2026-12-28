**English** | [日本語](CONTRIBUTING.ja.md)

# Contributing

## Development

Use the Node.js version pinned in `.nvmrc`. Run `corepack enable npm` once per Node.js installation to route `npm` and `npx` through Corepack. In this repository, Corepack uses the npm version pinned in the `packageManager` field of `package.json`.

Install dependencies from the lockfile, then run lint, tests, and build.

```sh
npm install --global corepack@0.37.0 --ignore-scripts
corepack enable npm
npm --version
npm ci
npm run release:check
```

Run `npm run typecheck` to check the TypeScript types for the CLI and tests.

## 🧱 Architecture

The following shows the process flow of npm-update-package.

```mermaid
flowchart TD
    start(["Start"]) --> options["Parse CLI options"]
    options --> check["Check for dependency updates"]
    check --> updates{"Updates available?"}
    updates -->|No| current["Report that packages are up to date"]
    current --> finish(["Finish"])
    updates -->|Yes| remote["Read and parse the Git remote"]
    remote --> valid{"Valid repository URL?"}
    valid -->|No| abort(["Exit with an error"])
    valid -->|Yes| state["Fetch repository, branches, and pull requests"]
    state --> setup["Ensure the update label exists and select a package manager"]
    setup --> nextPackage{"Another package to process?"}
    nextPackage -->|No| results["Report created, skipped, and failed updates"]
    results --> finish
    nextPackage -->|Yes| branch{"Target branch already exists on the remote?"}
    branch -->|Yes| skip["Record the update as skipped"]
    branch -->|No| older{"Skip strategy and an older pull request exists?"}
    older -->|Yes| skip
    skip --> nextPackage
    older -->|No| local["Create a temporary local branch"]
    local --> update["Update the package and lockfile"]
    update --> updated{"Update succeeded?"}
    updated -->|No| failed["Record the failed update"]
    failed --> cleanup["Restore the files, switch back, and remove the local branch"]
    updated -->|Yes| push["Apply identity overrides only to the commit and push the changes"]
    push --> pr["Create the pull request"]
    pr --> replace{"Replace strategy?"}
    replace -->|Yes| close["Close older pull requests"]
    close --> cleanup
    replace -->|No| cleanup
    cleanup --> nextPackage
```

### Package rule matching

Package rules follow Renovate's pattern conventions. Use `minimatch` with `dot: true` and `nocase: true` for package-name globs. Use `re2js` for the RE2 syntax supported by `matchPackageNames` and `allowedVersions`. Its JavaScript implementation avoids a native build dependency. [Renovate pattern matching](https://docs.renovatebot.com/string-pattern-matching/)

When evaluating a replacement, check which patterns it accepts and which inputs they match. The tests cover case-insensitive globs, brace ranges, exclusions, and unsupported RE2 syntax.

### Ignore patterns

Ordinary updates, version constraints and type alignment share the [same exclusion predicate](src/options/compilePackageExclusions.ts). Exact names in `ignoreDeps` take priority over the last matching `enabled` setting. Pass the predicate to npm-check-updates to avoid interpreting names as globs.

## Releasing a new version

For a major release, update the [English](docs/migration.md) and [Japanese](docs/migration.ja.md) migration guides in one pull request and merge it into `master` before opening the release pull request. Put the newest migration first. Use the same anchor in both languages (for example, `<a name="v8"></a>`). Cover runtime requirements, changes to configuration, CLI arguments and defaults, and include before and after examples.

### Prepare the release pull request

Update `master` and create a release branch.

```sh
git switch master
git pull --ff-only
git switch -c release
```

Choose the version bump that matches the changes in this release. [Semantic Versioning guidelines](https://semver.org/)

- `npm version major`
- `npm version minor`
- `npm version patch`

Push the release branch, open a pull request, and merge it into `master`.

```sh
git push --set-upstream origin release
```

### Publish the package and GitHub release

Update `master` after the pull request is merged. Install the locked dependencies, run the release checks, and publish to npm.

```sh
git switch master
git pull --ff-only
corepack enable npm
npm --version
npm ci
npm run release:check
npm publish
```

Create a [GitHub release](https://github.com/npm-update-package/npm-update-package/releases/new) for the published version and [generate the release notes automatically](https://docs.github.com/en/repositories/releasing-projects-on-github/automatically-generated-release-notes).

For a major release, add links to both migration sections at the top of the generated release notes. Replace `v8` in this example with the major version you are releasing.

```md
[Migration guide for v8](https://github.com/npm-update-package/npm-update-package/blob/master/docs/migration.md#v8) · [v8 への移行ガイド](https://github.com/npm-update-package/npm-update-package/blob/master/docs/migration.ja.md#v8)
```
