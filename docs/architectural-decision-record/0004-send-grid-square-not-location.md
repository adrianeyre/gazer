# Send a Grid Square, never the exact location

Finding nearby aircraft means telling the aircraft source roughly where the Observer is. The browser sends only a Grid Square about 25 km wide, and the exact position never leaves the device. This protects privacy. Since [ADR-0007](0007-fetch-live-data-in-the-browser.md), the browser sends the centre of the square straight to the source.

## Consequences

- The browser asks for a wider radius than is shown, and trims the result using the exact position.
- The source sees the visitor's IP address as well as the square. The privacy note says so.
- A larger square would be more private, but would download more unwanted aircraft.
