# Show aircraft only when the clock is Live

One clock drives the whole sky, but the feeds give only current aircraft positions. When the clock is Scrubbed, aircraft are hidden, with a note and a "Back to live" button. A plane left frozen, or still moving, against a sky at a different time would be wrong.

## Considered Options

- **Record positions so they can be replayed:** rejected for v1 because it needs storage and would only cover areas someone had been watching.

## Consequences

- Polling stops while the clock is Scrubbed, which saves quota.
- Shared links to a past or future time never include aircraft.
