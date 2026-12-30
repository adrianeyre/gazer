# Fetch live data in the browser, with no server

Gazer runs entirely from GitHub Pages. The visitor's browser gets aircraft from AvioADSB and orbital data from CelesTrak, and there is no proxy on Vercel or anywhere else. This replaces [ADR-0001](0001-stateless-proxy-for-live-data.md) and changes [ADR-0002](0002-github-pages-site-vercel-proxy.md) and [ADR-0003](0003-on-demand-orbital-data.md).

ADR-0001 assumed that no aircraft source could be used from a browser without a key, after checking four. On 2026-12-29 a wider check found that AvioADSB can, and that CelesTrak can too ([results](../spikes/sources-from-a-browser.md)). The owner did not want a second host.

## Considered Options

- **Proxy on Vercel:** already built but never deployed. It could use adsb.lol, but every visitor would share 1,000 requests a day, and shared addresses might be refused.
- **Proxy on another host, such as Cloudflare Workers:** the same shared quota, and another service to run.
- **A FlyItalyADSB key in the page:** a much higher limit, but anyone could copy the key and use up its quota. Kept as a possible backup if they allow it.

## Consequences

- There is nothing to deploy, pay for or protect except the site.
- Each visitor's network has its own quota of 100 aircraft requests a day. Polling is therefore every 30 seconds, then every 60, and planes stop after about 90 minutes a day.
- Without a key, AvioADSB answers within 100 nautical miles of a point, so the Globe View shows aircraft in that range and not 250.
- AvioADSB's terms may not cover a public site, so planes stay off it until AvioADSB agrees. If no source agrees, Gazer launches without planes.
- AvioADSB and CelesTrak see visitors' IP addresses.
- The data is CC BY-NC 4.0, so Gazer must stay non-commercial while it uses AvioADSB.

## Planes on the public site

On 2026-12-30 the owner switched planes on for the public site, before AvioADSB had answered. This changes the consequence above that they would wait.

- AvioADSB's terms offer the free API for "personal projects, education and research", and do not say whether a public, non-commercial site counts. They forbid getting round limits by "distributing requests across networks". Each visitor uses only their own network's quota, but whether AvioADSB is content with that is still not known.
- A notice tells each visitor once that the planes are AvioADSB's, and that they run out each day.
- If AvioADSB objects, set `hasPlanes` to `false` in `src/data/public-site.ts` and deploy. That stops every request to it.
