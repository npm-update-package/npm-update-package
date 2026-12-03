**English** | [日本語](CONTRIBUTING.ja.md)

# Contributing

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
npm ci
npm run release:check
npm publish
```

Create a [GitHub release](https://github.com/npm-update-package/npm-update-package/releases/new) for the published version and [generate the release notes automatically](https://docs.github.com/en/repositories/releasing-projects-on-github/automatically-generated-release-notes).
