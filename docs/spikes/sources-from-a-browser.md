# Spike: which data sources can a browser call directly?

Issue #19. PRD 5.1 and 5.2, ADR-0007. Checked on 2026-12-29.

**Status: answered.** This spike first asked whether the sources accept requests from Vercel. That was never tested, because Gazer no longer uses a server.

## Answer

| Source | Works from a page on another site? | What was seen |
| --- | --- | --- |
| CelesTrak | **Yes** | `Access-Control-Allow-Origin: *` on the `stations` group |
| AvioADSB | **Yes, no key** | `Access-Control-Allow-Origin: *`. 77 aircraft within 54 nautical miles of Greenwich |
| FlyItalyADSB | **Probably, with a key** | The preflight request allows any site and the `X-Api-Key` header. Not tried with a key |
| airplanes.live | **Only with a key** | Allows any site, but returns HTTP 403 without a key |
| adsb.lol | **No** | Answers, but sends no CORS header |
| adsb.fi | **No** | Answers, but sends no CORS header |
| OpenSky Network | **No** | CORS allows only its own site |

These were single requests from one home connection, sent by `curl` with `Origin: https://gazer.adrianeyre.co.uk`. They show what the headers allow.

The `/spikes/` page was then opened from the local server. In Chromium 159, both CelesTrak's `stations` group and AvioADSB worked. In WebKit 27.2, AvioADSB worked, and CelesTrak was not asked again, to stay within its limit. Each browser showed 95 aircraft within 65 nautical miles of Greenwich's Grid Square.

## AvioADSB's limits without a key

- 1 request per 10 seconds and 100 a day, counted per network. Response headers give the requests left and the reset time, and a browser may read them.
- At most 100 nautical miles from the point. 250 returned HTTP 422: "radius is limited to 100 nm on the anonymous tier". The Sky View needs about 65.
- [Its terms](https://avioadsb.org/terms) offer the free API for "personal projects, education and research" and license the data under CC BY-NC 4.0. They forbid "distributing requests across networks" to get round limits. #18 asks whether Gazer is acceptable.

## CelesTrak's limits

- One download per group in each 2-hour update.
- It refused a second download of the full catalogue from the same address within 2 hours, with HTTP 403. Its [usage policy](https://celestrak.org/usage-policy.php) says that it has begun to enforce this for large groups. `stations` and `visual` were not refused.
