# Contributing to Gazer

## Set up

[Getting started](docs/getting-started.md) has the steps for Windows, macOS and Linux. `pnpm dev` then runs the site at http://localhost:5210, and reloads as you edit.

## Commands

| Command               | What it does                                                              |
| --------------------- | ------------------------------------------------------------------------- |
| `pnpm dev`            | Runs the site locally                                                     |
| `pnpm dev:phone`      | Runs the site over HTTPS, so that a phone on the same network can open it |
| `pnpm build`          | Builds the site into `dist`                                               |
| `pnpm preview`        | Serves the last build at http://localhost:5211                            |
| `pnpm build:public`   | Builds the public site into `dist-public`                                 |
| `pnpm preview:public` | Serves that at http://localhost:5212                                      |
| `pnpm lint`           | Checks the code with oxlint                                               |
| `pnpm format`         | Formats every file with Prettier                                          |
| `pnpm typecheck`      | Checks the types of the site and scripts                                  |
| `pnpm test`           | Runs the unit tests once                                                  |
| `pnpm test:watch`     | Runs the unit tests again after each change                               |
| `pnpm test:browser`   | Runs the browser smoke tests on the last of both builds                   |
| `pnpm bundle-size`    | Fails if the last build's code is over 1.5 MB gzipped                     |
| `pnpm measure`        | Measures the last builds against the performance targets                  |
| `pnpm check-cameras`  | Asks YouTube and NOAA if every Onboard Camera still works                 |
| `pnpm audit`          | Lists known security problems in the dependencies                         |

The browser smoke test needs its browser once: `pnpm exec playwright install chromium`. It answers for every outside service itself, so it uses nobody’s quota.

`pnpm convert-cities <folder>` makes the city list again from newer GeoNames files. The comment at the top of [`scripts/convert-cities.ts`](scripts/convert-cities.ts) says which files it needs. It also reads the shapes and facts of the Countries in `src/data/landmarks`, to know which land a City is in and which are Capitals, so run it again after either changes.

`pnpm convert-stars <folder>` does the same for the stars and constellations. The comment at the top of [`scripts/convert-stars.ts`](scripts/convert-stars.ts) says which files it needs. Running it twice on the same files gives the same result.

`pnpm convert-coastlines <folder>` does the same for the coastlines of the Globe View, from one Natural Earth file. The comment at the top of [`scripts/convert-coastlines.ts`](scripts/convert-coastlines.ts) says which.

`pnpm convert-borders <folder>` does the same for the shapes and borders of continents, Countries and Territories, from three Natural Earth files. The comment at the top of [`scripts/convert-borders.ts`](scripts/convert-borders.ts) says which. What each land is called and whether it is a Country is decided in [`src/data/landmarks/landmarks.ts`](src/data/landmarks/landmarks.ts), as [ADR-0009](docs/architectural-decision-record/0009-countries-by-united-nations-status.md) says.

`pnpm gather-facts` asks Wikidata again for the facts on their cards. Corrections go in [`scripts/facts-by-hand.ts`](scripts/facts-by-hand.ts), each with its source, and `pnpm gather-facts --offline` then puts them in without asking Wikidata.

`scripts/convert-object-detail.sh <folder>` makes the textures and satellite models of the Object Detail View again, and `scripts/convert-relief.py <folder>` the relief of the Moon, Mars and Mercury. `scripts/convert-aircraft.sh <folder>` makes the aircraft models. The comment at the top of each says which files and tools it needs. On Windows, run the shell scripts in WSL.

`scripts/draw-badges.py` models the Badges in Blender and takes their pictures. `pnpm draw-icons` draws the app's icons again from the SVG files in `public`. `pnpm take-screenshots` takes the pictures in the README again, and draws the one for shared links. [Look and feel](docs/design.md) says how to use both.

`pnpm copy-orbital-data` puts a copy of the default satellites in `public/orbital-data`, which is not committed. The site uses it when CelesTrak cannot be reached and there is no earlier download. Run it before the build of each deploy. It takes the copy from CelesTrak, or else from the live site, and keeps one made less than 2 hours ago.

## The public site

The public site leaves out the airlines and routes of planes, which are not free to use there yet. The settings are in [`src/data/public-site.ts`](src/data/public-site.ts), and `pnpm dev` and `pnpm build` ignore them. The deploy workflow uses `pnpm build:public`, after every merge into `main`. It does nothing until the repository is public and has a variable called `DEPLOY_SITE` with the value `true`. [Launch Gazer](docs/launch.md) has the steps.

Each build adds a Content Security Policy, from [`scripts/content-security-policy.ts`](scripts/content-security-policy.ts). A new outside address has to be added there. The policy does not apply to `pnpm dev`, so run the smoke tests.

[Performance results](docs/performance.md) explains how to measure the site, on a computer or a phone.

## Words on the screen

Everything the site says is in [`src/text/en.ts`](src/text/en.ts), so that it can be translated, the facts are in [`src/text/facts.ts`](src/text/facts.ts) and what there is to learn about each object is in [`src/text/learn`](src/text/learn), both with their sources. The stories of Landmarks are in [`src/text/stories`](src/text/stories), a file for each continent, and what is said about disputed Territories is in [`src/text/disputed.ts`](src/text/disputed.ts). A test fails if a component has words of its own. Every distance, height and speed goes through [`src/ui/units.ts`](src/ui/units.ts), so that the choice of units applies to all of them.

## Links that people have shared

A shared link gives a star by its place in the star list. If the list changes, or a link would come to mean something else, raise `VERSION` in [`src/ui/share/share-link.ts`](src/ui/share/share-link.ts). Older links then open the usual view with a message.

## Try the offline version

`pnpm dev` has no offline support. Run `pnpm build` and `pnpm preview`, open the site once, and then switch off the network in the browser's developer tools.

## Try it on a phone

Phones share which way they point only with pages that use HTTPS, so `pnpm dev` is not enough.

1. Connect the phone to the same network as the computer.
2. On the computer, run `pnpm dev:phone`. It makes its own certificate, which stays in `node_modules` and is never committed.
3. On the phone, open the “Network” address it prints, such as `https://192.168.1.20:5210/`. If there are several, use the one on the network they share.
4. The browser warns that the connection is not private, because nobody vouches for the certificate. This is expected here.
   - iPhone, in Safari: tap “Show Details”, then “visit this website”, then “Visit Website”.
   - Android, in Chrome: tap “Advanced”, then “Proceed to” the address.
5. Choose a place, then tap “Point your phone”. An iPhone asks for access to motion and orientation. Tap “Allow”.

If the page does not open, check that the computer’s firewall lets the connection in. Guest networks often stop devices from reaching each other, so try another network or the phone’s own hotspot.

If the phone never says which way it points, check that the address starts with `https`. On an iPhone where you tapped “Cancel”, close Safari completely and open the page again.

To record what the sensors say, for a test or a bug report, open the same address followed by `/spikes/phone.html`.

## Where things are

- [Product requirements (PRD)](docs/product-requirements-document/gazer-prd.md): what Gazer does and why. Section 6.3 lists the folders.
- [How it works](docs/architecture.md): what it is built with, and what each folder holds.
- [Look and feel](docs/design.md): themes, dialogs, icons and shared links.
- [Releases](docs/releases.md): versions, the changelog and the live site.
- [Glossary](GLOSSARY.md): the project's terms, and the words to avoid.
- [Architectural decision records (ADRs)](docs/architectural-decision-record/): decisions already made, and the reasons.
- [Spike results](docs/spikes/): what was tried before building, and the numbers.
- [Performance](docs/performance.md) and [accessibility](docs/accessibility.md) results: what was measured, and on what.
- [Launch steps](docs/launch.md): what is left for v1.0.
- [Attribution](docs/ATTRIBUTION.md): the source and licence of every asset and data source.

## Make a change

1. Pick an issue, or open one from a template.
2. Create a branch from `main`, such as `feat/night-theme` or `fix/drag-direction`.
3. Make the change, with tests.
4. Run `pnpm lint`, `pnpm format:check`, `pnpm typecheck`, `pnpm test`, `pnpm build`, `pnpm build:public`, `pnpm bundle-size` and `pnpm test:browser`. CI runs the same commands, each on a machine of its own ([`checks.yml`](.github/workflows/checks.yml)), so that they take about as long as the slowest.
5. Start each commit, and the title of the pull request, with its type, such as `feat:` or `fix:`. This decides the next version, and becomes the changelog. [Releases](docs/releases.md#what-commits-have-to-look-like) has the list.
6. Merge `main` into your branch and fix any conflicts.
7. Open a pull request. Say what changed and how you tested it, and add `Closes #` with the issue number.
8. Merge once CI passes and the review is done.

CI does not run while the repository is private. Until it is public, run the commands in step 4 on a clean clone and give the results in the pull request.

If a change goes against the PRD or an ADR, update the document in the same pull request. Record a new decision as an ADR when it is hard to reverse and the reason would not be obvious later.

Dependencies have exact versions in `package.json` and `pnpm-lock.yaml`. Commit both files together, because CI refuses a lockfile that is out of date.

## Definition of Done

An issue is done when:

- [ ] Every acceptance criterion in the issue is met
- [ ] New behaviour has tests, and the issue's Testing section has been followed
- [ ] CI passes
- [ ] Names in the code, the interface and the documents use the terms in the glossary
- [ ] Everything that works with a mouse or finger also works with a keyboard, and keyboard focus is visible
- [ ] Every new asset or data source has an entry in `docs/ATTRIBUTION.md`, which the site shows
