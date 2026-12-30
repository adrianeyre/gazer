# Spike: work out the ISS position in a web worker

Issue #20. PRD 5.2, 6.4 and 6.6. Measured on 2026-12-29.

**Status: answered, except for a real phone.** The phone figures below are estimates until someone runs the test on one.

## Answer

- **The path works.** A worker loads the `stations` group from CelesTrak and works out where the ISS is with satellite.js 7.2.0.
- **It is accurate enough.** Five positions are all within 0.33 degrees of NASA JPL's, against a target of 1 degree.
- **8 ms is realistic for the default satellites** (about 170) on a phone. The estimate is under 1 ms.
- **8 ms is not realistic for the full catalogue in one go.** A fast laptop only just manages it, and a phone would probably take 20 to 55 ms.

## Recommendation

- Keep 8 ms as the limit for one uninterrupted piece of work. Update the default satellites in one piece, and the full catalogue in slices of about 2,000. PRD 5.2 and 6.6 now say this.
- The work is off the main thread, so a slow update delays positions but does not freeze the screen. Drawing between updates (#50) hides the delay.
- **Changed by #66:** use the plain JavaScript functions for the full catalogue too. [Below](#the-full-catalogue-66) are the figures. WebAssembly is not needed, and nor is its line in the Content Security Policy. The next two points are what the spike first said.
- Use satellite.js's plain JavaScript functions for the default satellites. Use its WebAssembly `BulkPropagator` for the full catalogue (#66): it takes about two thirds of the time for the same work.
- WebAssembly needs `'wasm-unsafe-eval'` in the Content Security Policy (#104).

## Accuracy

Seen from Greenwich (51.4779, -0.0015, 46 m), with CelesTrak's elements for 2026-12-28 16:02 UTC. The reference is [JPL Horizons](https://ssd.jpl.nasa.gov/horizons/), target -125544, airless apparent azimuth and elevation.

| Time (UTC, 2026-12-29) | Gazer azimuth, elevation | JPL azimuth, elevation | Apart |
| --- | --- | --- | --- |
| 00:03 | 134.67, 17.74 | 134.79, 17.75 | 0.12 degrees |
| 01:35 | 243.09, 6.34 | 243.10, 6.31 | 0.03 degrees |
| 01:39 | 157.55, 60.89 | 158.14, 60.91 | 0.29 degrees |
| 03:16 | 76.25, 71.69 | 75.98, 72.00 | 0.32 degrees |
| 04:52 | 231.23, 50.04 | 231.61, 49.92 | 0.28 degrees |

JPL's ISS path is also based on published orbital elements, so this checks our calculation more than the elements themselves. `src/data/satellites/satellite.test.ts` holds these values.

## Speed

Mean time in milliseconds for one update of every satellite, with the 95th percentile in brackets. Satellites are picked evenly from CelesTrak's full catalogue of 17,019.

| Satellites | Method | Laptop, Chromium 161 | Laptop, WebKit 27.2 | Slowed 4 times | Slowed 6 times |
| --- | --- | --- | --- | --- | --- |
| 200 | JavaScript, direction only | 0.08 (0.10) | 0.07 (0.08) | 0.34 (0.36) | 0.50 (0.53) |
| 200 | WebAssembly, direction only | 0.05 (0.06) | 0.05 (0.05) | 0.20 (0.22) | 0.31 (0.32) |
| 200 | WebAssembly, with height, speed and sunlight | 0.09 (0.11) | 0.09 (0.10) | 0.38 (0.40) | 0.57 (0.61) |
| 17,000 | JavaScript, direction only | 7.33 (9.23) | 6.56 (7.33) | 29.64 (31.10) | 45.43 (47.40) |
| 17,000 | WebAssembly, direction only | 4.84 (5.42) | 4.81 (5.25) | 19.48 (20.20) | 29.08 (30.00) |
| 17,000 | WebAssembly, with height, speed and sunlight | 8.63 (9.87) | 8.37 (9.33) | 34.41 (35.40) | 52.94 (54.30) |

- The laptop is an Apple M5 Max, which is among the fastest. The browsers were Playwright's builds, and the work ran in a worker.
- "Slowed" is Chromium's CPU throttling on the same laptop, standing in for a phone. Throttling does not reach workers, so those two columns ran on the page's main thread. Unthrottled, the main thread was within 7% of the worker.
- Reading the full catalogue's CSV took 46 to 75 ms, once per download.

### The site's own update (#50)

What the worker does for the 158 default satellites, with height, speed, sunlight and copying the result. Measured on the same laptop's main thread in Chromium, on 2026-12-29.

| | Mean ms | 95th percentile ms |
| --- | --- | --- |
| Laptop | 0.26 | 0.32 |
| Slowed 4 times | 1.09 | 1.17 |
| Slowed 6 times | 1.68 | 1.79 |

The spike page measures the same work for 200 satellites, in the row "As the site does it, with everything". On a phone, that row should be under 8 ms.

### The full catalogue (#66)

The first version of the site's update did several things again for each satellite that are the same for them all, such as the Observer's place on the turning Earth. It also worked out directions and heights that nobody might look at. Now the worker does the shared part once, and the page works out the rest only for what it shows. Measured on the same laptop's main thread in Chromium, on 2026-12-29, with 17,130 satellites in 10 slices.

| | Default satellites, mean ms | A slice of 2,000, mean ms | A slice of 2,000, 95th percentile ms | Reading the full catalogue, ms |
| --- | --- | --- | --- | --- |
| Laptop | 0.06 | 0.57 | 0.62 | 68 |
| Slowed 4 times | 0.19 | 2.42 | 2.60 | 194 |
| Slowed 6 times | 0.29 | 3.67 | 3.88 | 265 |

- Every slice is well under 8 ms, so JavaScript is enough.
- The page drew 60 frames a second in the Sky View, and in the Globe View while it was dragged, even slowed 6 times. Slowing the CPU does not slow the graphics chip, so a real phone may differ (#127).
- The catalogue takes 31 MB in the worker and 8 MB in the page. Switching it off gives all but about 1 MB of each back.

## Still to do: a real phone

1. Connect the phone to the same network as the computer.
2. Run `pnpm dev:phone`. It serves the site over HTTPS.
3. On the phone, open a "Network" address it prints, followed by `/spikes/`. The browser warns about the certificate, because the computer made it itself. Choose to continue.
4. Press **Measure** and wait about 30 seconds. CelesTrak may refuse the full catalogue if it was downloaded on the same network in the last 2 hours. The page then says when to try again.
5. Add the phone's model and its table here.

**Do not measure over plain HTTP on an iPhone.** WebKit ran the same work 7 to 20 times slower at an `http://` network address than over HTTPS. On the laptop, 17,000 satellites in JavaScript took 47 ms and not 5.5 ms. `localhost` and Chromium were not affected. The live site always uses HTTPS.
