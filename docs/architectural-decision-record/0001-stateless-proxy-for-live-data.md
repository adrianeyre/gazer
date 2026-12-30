# Use a stateless proxy for live data

**Superseded on 2026-12-29 by [ADR-0007](0007-fetch-live-data-in-the-browser.md).** A plane source that browsers can call directly was found, so no proxy is needed.

Gazer was meant to have no backend, with the browser calling the plane feeds directly. Tests on 2026-12-29 showed that this cannot work: adsb.lol and adsb.fi send no CORS header, OpenSky allows only its own site, and airplanes.live needs an API key. We therefore run one small proxy that fetches the data, hides any key and caches responses briefly. It has no accounts, database or stored user data.

## Considered Options

- **Fully static, with an airplanes.live key in the page:** rejected because anyone could copy the key and use up its quota.
- **No live planes in v1:** rejected because planes are a third of the product.

## Consequences

- Everyone shares the proxy's feed quota, so caching and polling rate matter.
- When the proxy or the feeds fail, planes stop but the rest of the sky keeps working.
