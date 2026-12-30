# Data and privacy

Gazer has no server. Your browser gets live data straight from its sources, as [ADR-0007](architectural-decision-record/0007-fetch-live-data-in-the-browser.md) explains. None of them needs a key.

| What | From | What is sent |
|---|---|---|
| Satellites | [CelesTrak](https://celestrak.org) | Nothing about you |
| Planes, when you run it yourself | [AvioADSB](https://avioadsb.org) | The middle of a square about 25 km wide that you are somewhere inside |
| A plane's airline and usual route | [adsbdb](https://www.adsbdb.com) | The callsign of the plane you picked out |
| Pictures from the GOES weather satellites, once you open one | [NOAA STAR](https://www.star.nesdis.noaa.gov/goes/index.php) | Nothing about you |
| Video from the ISS, once you press play | NASA, on [YouTube](https://www.youtube.com) | Which site you are on. YouTube also stores data on your device |
| Sun, Moon, planets, stars and constellations | Worked out in the browser | Nothing |

Each source can see your IP address, as any site you visit can. The Privacy Policy and the Cookie Policy in the footer of the site say what is kept on the device.

## The public site

The public site has no planes until AvioADSB agrees to them, and no routes until adsbdb's are free to use. [`src/data/public-site.ts`](../src/data/public-site.ts) has the two switches. `pnpm dev` and `pnpm build` ignore them.

## Limits

Running the site locally uses real quotas:

- **AvioADSB** allows each network 100 requests a day, which is about 90 minutes of planes. Gazer stops asking while its tab is hidden.
- **NOAA** states no limit. Gazer looks for a picture every 10 minutes at most by itself, only while its window can be seen, and not when the browser saves data.
- **CelesTrak** asks for one download every 2 hours. The browser keeps each one, along with any wait after an error. Clearing the site's data makes Gazer forget both, so avoid doing that repeatedly.

The automatic tests answer for every source themselves, so they use nobody's quota.

## Pictures, models and facts

Planet pictures are from Solar System Scope, and heights and most spacecraft from NASA. The aircraft models are Flightradar24's, under the GNU GPL. What the cards say is written for Gazer from the sources that each links to. [ATTRIBUTION.md](ATTRIBUTION.md) has the author and licence of everything, and the site shows the same list under "Credits and licences" in the settings.

## See the raw data

Run `pnpm dev` and open http://localhost:5210/spikes/. It shows where the ISS is now and the aircraft near Greenwich, and times the satellite calculations. It is not part of the build.
