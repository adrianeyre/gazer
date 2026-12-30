# Fetch orbital data on demand instead of rebuilding the site

**Changed on 2026-12-29 by [ADR-0007](0007-fetch-live-data-in-the-browser.md).** Orbital data is still fetched on demand, with no scheduled job. The visitor's browser now fetches it from CelesTrak and keeps it for at least 2 hours, so the consequences below about the proxy, the CDN and the Runtime Cache no longer apply.

The first plan was a GitHub Action that fetched CelesTrak data and redeployed the site every 2 hours. Instead, the proxy fetches it when someone asks and the CDN caches it for 2 hours, which matches CelesTrak's update cycle. This avoids 12 deploys a day, and GitHub's habit of delaying scheduled workflows and pausing them after about 60 days without activity.

## Consequences

- CelesTrak blocks addresses that ignore errors, so the proxy caches errors for at least 15 minutes. Vercel's CDN does not keep error responses, so the proxy records errors, with the last good copy, in Vercel's Runtime Cache. That is a cache, not a database: it can lose data early, and then the proxy asks CelesTrak again.
- Satellites now depend on the proxy. Each deploy bundles a fallback copy, but that copy ages if the site is not redeployed.
- The CDN caches by region, but the proxy runs in one region and its instances share the Runtime Cache. CelesTrak should therefore see about one request per group every 2 hours.
