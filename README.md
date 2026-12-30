# Gazer

[![CI](https://github.com/adrianeyre/gazer/actions/workflows/ci.yml/badge.svg)](https://github.com/adrianeyre/gazer/actions/workflows/ci.yml)
[![Release](https://github.com/adrianeyre/gazer/actions/workflows/release.yml/badge.svg?branch=main)](https://github.com/adrianeyre/gazer/actions/workflows/release.yml)
[![Latest release](https://img.shields.io/github/v/release/adrianeyre/gazer?sort=semver)](https://github.com/adrianeyre/gazer/releases/latest)
[![Website](https://img.shields.io/website?url=https%3A%2F%2Fgazer.adrianeyre.co.uk&label=gazer.adrianeyre.co.uk)](https://gazer.adrianeyre.co.uk)
[![Licence: MIT](https://img.shields.io/badge/licence-MIT-blue)](LICENSE)
[![Node](https://img.shields.io/badge/node-%3E%3D26-339933?logo=node.js&logoColor=white)](package.json)
[![pnpm](https://img.shields.io/badge/pnpm-12-F69220?logo=pnpm&logoColor=white)](package.json)
[![TypeScript](https://img.shields.io/badge/TypeScript-7-3178C6?logo=typescript&logoColor=white)](tsconfig.json)
[![Accessibility](https://img.shields.io/badge/WCAG-2.2%20AA-6f42c1)](docs/accessibility.md)
[![Conventional Commits](https://img.shields.io/badge/Conventional%20Commits-1.0.0-FE5196?logo=conventionalcommits&logoColor=white)](https://www.conventionalcommits.org)
[![semantic-release](https://img.shields.io/badge/semantic--release-conventionalcommits-e10079?logo=semantic-release)](https://github.com/semantic-release/semantic-release)

**See everything overhead.** Gazer is a live 3D map of the sky above you: satellites, the Sun, the Moon, planets, stars and constellations, and the planes near you. Pick anything out to learn about it, and fly to a planet, a spacecraft or a plane to see it close up. It runs in your browser, is free, and needs no account.

## What it does

- **Shows your sky as it is now**, or at any time from 1900 to 2100. On a phone, point it at the sky.
- **Teaches as you explore.** Every planet, satellite, plane, star and constellation has a card with its story, its numbers and links to its sources.
- **Teaches geography too.** Every country on the globe has a card, and a quiz asks you to find countries, name them or give their capitals.
- **Flies you there.** Planets fill the screen in up to 8K, satellites and planes are detailed 3D models, and constellations fill the view. Zoom out from the sky to the globe and the whole Solar System without a break.
- **Shows what they see.** Live video from the International Space Station, and the latest picture of the whole Earth from two weather satellites.
- **Tells you when to look up**, with the next 7 days of visible passes, ready for your calendar.
- **Suits you.** Windows that move, resize and stay where you put them, light and dark modes, six themes, a red night theme, Kid mode, and a full list for screen readers.
- **Keeps to itself.** No accounts, and no cookies, adverts or tracking of its own. Your exact position never leaves your device. YouTube, which plays the video from the ISS, is contacted only once you press play.

[Everything it can do](docs/using-gazer.md)

## Have a look

<table>
  <tr>
    <td width="50%"><img src="docs/images/sky.webp" width="400" alt="The night sky over Greenwich, facing Orion, with a card that explains the constellation" /><br /><b>The sky above you</b></td>
    <td width="50%"><img src="docs/images/plane.webp" width="400" alt="An airliner above the clouds, with a card about its flight" /><br /><b>A plane</b>. Airlines and routes show only when you run it yourself</td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/images/saturn.webp" width="400" alt="Saturn and its rings, close up, with facts beside it" /><br /><b>Saturn</b></td>
    <td width="50%"><img src="docs/images/uranus.webp" width="400" alt="Uranus on its side, inside its thin rings" /><br /><b>Uranus</b></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/images/iss.webp" width="400" alt="The International Space Station over a sunlit Earth" /><br /><b>The International Space Station</b></td>
    <td width="50%"><img src="docs/images/hubble.webp" width="400" alt="The Hubble Space Telescope above the Earth" /><br /><b>Hubble</b></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/images/mars.webp" width="400" alt="Mars, close up, with its volcanoes and canyons" /><br /><b>Mars</b></td>
    <td width="50%"><img src="docs/images/planets.webp" width="400" alt="The planets on their orbits around the Sun" /><br /><b>Planets</b></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/images/globe.webp" width="400" alt="The Earth at night, with city lights and the satellites around it" /><br /><b>Globe</b></td>
    <td width="50%"><img src="docs/images/around-earth.webp" width="400" alt="The Earth from far away, with the Sun, the Moon and planets around it" /><br /><b>Globe, zoomed out</b></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/images/badges.webp" width="400" alt="Eight medals in the Spotted Log, five in colour and three still grey" /><br /><b>Badges for what you spot</b></td>
    <td width="50%"><img src="docs/images/menu.webp" width="400" alt="The menu, with a list of what is in it on the left" /><br /><b>Everything in one menu</b></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/images/windows.webp" width="400" alt="A card and the list of passes, on either side of the globe" /><br /><b>Windows that go where you put them</b></td>
    <td width="50%"><img src="docs/images/phones.webp" width="400" alt="Three phones, with the sky, the Moon close up and the red night theme" /><br /><b>On a phone</b></td>
  </tr>
</table>

## Run it

You need [Git](https://git-scm.com), [Node.js](https://nodejs.org) 26 or later and [pnpm](https://pnpm.io) 12. The same commands work on Windows, macOS and Linux:

```sh
git clone https://github.com/adrianeyre/gazer.git
cd gazer
pnpm install
pnpm dev
```

Then open http://localhost:5210.

**[Getting started](docs/getting-started.md)** shows how to install all three on [Windows](docs/getting-started.md#windows), [macOS](docs/getting-started.md#macos) and [Linux](docs/getting-started.md#linux), how to try the finished site, and what to do if something goes wrong.

## Find out more

| Read                                       | To learn                                                                |
| ------------------------------------------ | ----------------------------------------------------------------------- |
| [Getting started](docs/getting-started.md) | How to set up and run Gazer on Windows, macOS and Linux                 |
| [Using Gazer](docs/using-gazer.md)         | Everything it can do, and the keys to do it with                        |
| [Data and privacy](docs/data-sources.md)   | Where the data comes from, what is sent where, and the limits           |
| [How it works](docs/architecture.md)       | What it is built with, and where everything is                          |
| [Look and feel](docs/design.md)            | Themes, dialogs, icons, and how it appears in searches and shared links |
| [Releases](docs/releases.md)               | How versions, the changelog and the live site are made                  |
| [Contributing](CONTRIBUTING.md)            | The commands, and how to make a change                                  |
| [All the documents](docs/README.md)        | These and the rest: requirements, decisions, tests and results          |

[CHANGELOG.md](CHANGELOG.md) lists what is in each version.

## Licence

The code is under the [MIT licence](LICENSE). Data, pictures and models have terms of their own, listed in [docs/ATTRIBUTION.md](docs/ATTRIBUTION.md). The aircraft models are under the [GNU GPL 2.0](src/data/detail/aircraft/LICENSE.txt).

Do not use Gazer for navigation, flight planning or anything where safety matters. Flight data comes from volunteers, and may be late, wrong or missing.
