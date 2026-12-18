**English** | [日本語](CONTRIBUTING.ja.md)

# Contributing

## Development

Use the Node.js version pinned in `.nvmrc`. The commands below install the npm version pinned in `package.json` (`packageManager`) in a temporary directory and put it first on the current shell’s PATH, just as CI does.

Install dependencies from the lockfile, then run lint, tests, and build.

```sh
npm_prefix="$(mktemp -d)"
npm install --global --prefix "$npm_prefix" "$(node -p 'require("./package.json").packageManager')"
export PATH="$npm_prefix/bin:$PATH"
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
    state --> setup["Ensure the update label exists, select a package manager, and configure Git"]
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
    updated -->|Yes| push["Commit and push the changes"]
    push --> pr["Create the pull request"]
    pr --> recreate{"Recreate strategy?"}
    recreate -->|Yes| close["Close older pull requests"]
    close --> cleanup
    recreate -->|No| cleanup
    cleanup --> nextPackage
```

### Package rule matching

Package rules follow Renovate's pattern conventions. Use `minimatch` with `dot: true` and `nocase: true` for package-name globs. Use `re2js` for the RE2 syntax supported by `matchPackageNames` and `allowedVersions`. Its JavaScript implementation avoids a native build dependency. [Renovate pattern matching](https://docs.renovatebot.com/string-pattern-matching/)

When evaluating a replacement, check which patterns it accepts and which inputs they match. The tests cover case-insensitive globs, brace ranges, exclusions, and unsupported RE2 syntax.

### Ignore patterns

For `ignoreDeps`, npm-check-updates defines how ignore patterns match and uses `picomatch` for globs. The package-rule update check uses the same glob and scoped-name matching to exclude ignored packages before querying the npm registry. [Ignore matcher](src/npm-check-updates/compileIgnoredPackagePattern.ts)

## Releasing a new version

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
npm_prefix="$(mktemp -d)"
npm install --global --prefix "$npm_prefix" "$(node -p 'require("./package.json").packageManager')"
export PATH="$npm_prefix/bin:$PATH"
npm --version
npm ci
npm run release:check
npm publish
```

Create a [GitHub release](https://github.com/npm-update-package/npm-update-package/releases/new) for the published version and [generate the release notes automatically](https://docs.github.com/en/repositories/releasing-projects-on-github/automatically-generated-release-notes).
