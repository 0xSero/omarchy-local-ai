# Releases

`main` is the default branch and carries releases only. Omarchy installs and updates a plugin from its default
branch (`omarchy plugin add`, `omarchy plugin update`), and the marketplace verifies its current commit, so `main`
moves once per release and stays still while the marketplace reviews it. Everything else lands on `dev`.

## Work

Open pull requests against `dev`. CI runs on both branches; a pull request to `main` from any branch other than
`dev` fails the `base` check.

## What needs a release

Any change to what an install uses: `Panel.qml`, `Body.qml`, `Model.js`, `manifest.json`, `fonts/`. The plugin holds
no model list, so new models and recipes need no release here: they reach people through the Local AI app. The usage
counter in `usage/` is deployed by hand from `dev` or `main` (`usage/README.md`) and is not part of a release.

## Cutting one

1. On `dev`: bump `manifest.json` and add the `CHANGELOG.md` section.
2. Open the release pull request `dev` -> `main` titled `release X.Y.Z: <what changed>` and squash-merge it.
3. Tag `vX.Y.Z` on that commit and push the tag. `release.yml` checks the tag, runs the suite, publishes the
   release with its archive, and merges `main` back into `dev` so the next release pull request shows only new work.
4. Marketplace: when no verify request is open, file one for the exact new `main` commit. While one is open, do
   not release; batch the work on `dev` until it is published. A reviewer's blocker is the only reason to release
   into an open request.

Installed 6.x copies see a release by themselves: their update check compares the checkout with `main` and offers
**Update Local AI**, which runs `omarchy plugin update`. From 7 the plugin has no update check of its own (it asks
nothing but the app on this machine); `omarchy plugin update` brings a release.
