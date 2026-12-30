# Releases

[semantic-release](https://semantic-release.gitbook.io) makes every release. Nobody edits the version or adds a release to the changelog by hand.

## What happens

When a pull request is merged into `main`, the [Release workflow](../.github/workflows/release.yml):

1. checks the types, the code, the unit tests and the size of the bundle, all at the same time
2. reads the commits since the last release, and works out the next version
3. writes the version in `package.json` and the changes in `CHANGELOG.md`, and commits both
4. adds a tag, such as `v1.2.0`, and publishes a GitHub release with the same notes
5. runs the [Deploy workflow](../.github/workflows/deploy.yml), so that the site shows the new version in its footer

If no commit calls for a release, steps 3 and 4 are left out and the site is still deployed. Step 5 does nothing until the repository has a variable called `DEPLOY_SITE` with the value `true`.

**None of this runs while the repository is private.** The first release, after it is public, will be 1.0.0. [Launch Gazer](launch.md) has the steps.

## What commits have to look like

The first line of each commit follows [Conventional Commits](https://www.conventionalcommits.org):

| Starts with | For | Next version after 1.2.3 |
|---|---|---|
| `fix:` | A bug | 1.2.4 |
| `perf:` | Something faster | 1.2.4 |
| `feat:` | Something new | 1.3.0 |
| `feat!:`, or `BREAKING CHANGE:` in the last part | Something that no longer works as it did | 2.0.0 |
| `docs:`, `test:`, `refactor:`, `style:`, `build:`, `ci:`, `chore:` | Anything else | No release |

If a pull request is squashed, its title becomes the commit, so the title has to follow this too.

## If it fails

- **The checks fail:** mend them in a new pull request. Its merge releases both.
- **It cannot push:** `main` may be protected. Let GitHub Actions past the rule.
- **Something else:** once it is mended, run the workflow again by hand. It carries on from the last tag, so nothing is released twice.

[`.releaserc.json`](../.releaserc.json) has the settings.
