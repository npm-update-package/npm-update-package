**English** | [日本語](CONTRIBUTING.ja.md)

# Contributing

## Development

Install dependencies from the lockfile, then run lint, tests, and build.

```sh
npm ci
npm run release:check
```

## 🧱 Architecture

The following shows the process flow of npm-update-package.

<!--
```plantuml
@startuml
start
group npm-update-package
:Initialize options;
group main
:Get outdated packages;

if (All packages are up-to-date) then (yes)
  end
else (no)
endif

:Fetch remote branches;
:Fetch pull requests;

if (Label does not exist) then (yes)
  :Create label;
else (no)
endif

:Initialize Git config;
group OutdatedPackagesProcessor

while (Package exists) is (yes)
  group OutdatedPackageProcessor
  if (Remote branch does not exist) then (yes)
    switch (outdatedPrStrategy)
    case (create)
      :Create branch;
      :Update package;
      :Create pull request;
      :Remove branch;
    case (recreate)
      :Create branch;
      :Update package;
      :Create pull request;
      :Close outdated pull requests;
      :Remove branch;
    case (skip)
      if (Outdated pull requests don't exist) then (yes)
        :Create branch;
        :Update package;
        :Create pull request;
        :Remove branch;
      else (no)
      endif
    endswitch
  else (no)
  endif
  end group
endwhile (no)

end group  /' OutdatedPackagesProcessor '/
:Show results;
end group  /' main '/
end group  /' npm-update-package '/
end
@enduml
```
-->

[![](https://www.plantuml.com/plantuml/png/hLH1Rjim4Bpp5NEpV31oboyf0ZGeK211Wpw0aTOM4OfaoMNTzFNLHfHQebPxoSKcTuSxdE7Ojubrv3nQzRPGv-XpW0lZ8OTUCns2xbxqcLJxoHassfgV11_OU9UE1JrgurHxJmoVMGxrAAScY38dD1-iNKlGaP33WVr1i7lmG0xDAwMz0iZrYcmYDCxlrRGp9wNQZyJTW4YZPy9prAuRP7QfXsmj8dtBb7XX_AoVoQBtbE0yWtwOn3KLshj8cWbMeCU_M2l5zuRHUNSovqNqGv7wM6GzHjzHIZugTHcC9JIbCtEdFKnQgQ-E-3q140bV_fJxRob0kXYnel7BpFZ4SLgSN-T-fqLTzwPuhgm658RZKlqQPCBoNiSQN9czzkIgtwj1XJ1IeSIxSzvPdsXDN1s2_ryilPYm-21cFroTWzwxtPRbst8s1MrBshuli2QpxETybjNyyAf65OHyprcJJ4ii2qAj3U1cjvrbx6vK-pJu2oAbRCNO-gJyz0LKLQ_yVHICkfq-ycX_0G00)](https://www.plantuml.com/plantuml/uml/hLH1Rjim4Bpp5NEpV31oboyf0ZGeK211Wpw0aTOM4OfaoMNTzFNLHfHQebPxoSKcTuSxdE7Ojubrv3nQzRPGv-XpW0lZ8OTUCns2xbxqcLJxoHassfgV11_OU9UE1JrgurHxJmoVMGxrAAScY38dD1-iNKlGaP33WVr1i7lmG0xDAwMz0iZrYcmYDCxlrRGp9wNQZyJTW4YZPy9prAuRP7QfXsmj8dtBb7XX_AoVoQBtbE0yWtwOn3KLshj8cWbMeCU_M2l5zuRHUNSovqNqGv7wM6GzHjzHIZugTHcC9JIbCtEdFKnQgQ-E-3q140bV_fJxRob0kXYnel7BpFZ4SLgSN-T-fqLTzwPuhgm658RZKlqQPCBoNiSQN9czzkIgtwj1XJ1IeSIxSzvPdsXDN1s2_ryilPYm-21cFroTWzwxtPRbst8s1MrBshuli2QpxETybjNyyAf65OHyprcJJ4ii2qAj3U1cjvrbx6vK-pJu2oAbRCNO-gJyz0LKLQ_yVHICkfq-ycX_0G00)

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
