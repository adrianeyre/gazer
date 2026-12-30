# Host the site on GitHub Pages and only the proxy on Vercel

**Changed on 2026-12-29 by [ADR-0007](0007-fetch-live-data-in-the-browser.md).** The site is still hosted on GitHub Pages. The proxy on Vercel is dropped, and nothing was ever deployed there.

The site is hosted on GitHub Pages from `adrianeyre/gazer`, as the owner chose. Pages cannot run code, so the proxy from [ADR-0001](0001-stateless-proxy-for-live-data.md) runs as a Vercel function, built from the same repository. Vercel serves data only, never the site.

## Considered Options

- **Everything on Vercel:** one deploy, one origin, no CORS setup and a preview for each PR. It was recommended, but the owner preferred GitHub Pages.
- **Proxy on Cloudflare Workers:** also workable. The proxy is small enough to move if Vercel's limits or shared addresses cause trouble.

## Consequences

- The proxy is on a different origin, so it must send CORS headers for the live site and local development.
- There are two deploys, so a change to the proxy's responses must keep working with the site already published.
- The site is published only when the repository becomes public at the end of coding, so Pages, DNS and live CORS are first tried at launch.
