# Performance results

The targets are in PRD 6.6 and in issue #165. Issue #100 set the first of them. Measured on 2026-12-29.

**Status: met on a computer. Frames a second on a real phone are not measured yet.** This page says how to measure them.

| Target | Result | Met |
|---|---|---|
| First interactive frame in under 3 seconds on 4G | 1.05 s at 9 Mbit/s and 60 ms | Yes, simulated |
| 60 FPS in the Sky View on a recent phone, with 300 aircraft and a few thousand satellites | 58 FPS on average on the computer, and 60 but for one long gap, with 300 aircraft and 17,159 satellites | **Not known.** Needs a phone |
| Memory stays level after switching between all four views 20 times | 24.5 MB after 4 times, 25.1 MB after 20, with Landmarks on | Yes |
| No unhandled errors in 30 minutes | None in 31 minutes | Yes |
| At least 58 FPS on the globe, on the computer, with borders, names and Cities | 58.5 FPS | Yes |
| Borders and country facts add at most 0.6 MB to opening the globe | 0.24 MB | Yes |
| The first load is at most 20 kB larger than before Landmarks | 11.4 kB larger | Yes |

## Devices

- **Computer:** Apple M5 Max with macOS (Darwin 27.2.0), using its graphics card through Metal, in Chromium 161 without a window.
- **Simulated phone:** the same computer, with a 412 by 915 screen, touch, and the processor slowed 4 times. This does not slow the graphics card, so it says nothing about a phone's.
- **Real phones:** none yet.

## Details

### First interactive frame

The time from opening the address until WebGL has drawn with the controls in place and the page can answer. Nothing was kept from an earlier visit, the files were compressed as GitHub Pages does, and the processor was slowed 4 times. Each is the middle of 5 runs. Everything on this page was measured with Landmarks and the quiz, but for the 30 minutes of use, which are from before them and before the sharper pictures and models of the close-up views.

| Connection | Public build | Local build |
|---|---|---|
| 4G: 9 Mbit/s, 60 ms | 1.05 s | 1.04 s |
| Slow 4G: 1.6 Mbit/s, 150 ms | 3.96 s | 3.96 s |

The target is for 4G. Slow 4G, a harsher setting that Lighthouse uses, takes 0.96 s longer than the target. Nearly all of that is the download.

### Frames a second

The view turned all the time for 15 seconds, so that every frame was drawn.

| Processor | Frames a second | Usual gap | Slowest 1% | Longest gap |
|---|---|---|---|---|
| Full speed | 58.3 | 16.7 ms | 16.8 ms | 433 ms |
| 4 times slower | 58.5 | 16.7 ms | 16.8 ms | 383 ms |

The screen allows 60 at most. One long gap in each run brings the average down. Every other frame was on time.

### The globe

The globe turned all the time for 15 seconds, with borders, names, up to 150 Cities and the same sky. Each was measured twice, and this is the slower.

| From | Processor | Frames a second | Slowest 1% | Longest gap |
|---|---|---|---|---|
| Far out | Full speed | 58.5 | 16.8 ms | 383 ms |
| A continent | Full speed | 58.5 | 16.8 ms | 383 ms |
| Close up | Full speed | 58.5 | 16.8 ms | 383 ms |
| Far out | 4 times slower | 58.5 | 16.8 ms | 383 ms |
| A continent | 4 times slower | 58.5 | 16.8 ms | 367 ms |
| Close up | 4 times slower | 58.6 | 16.8 ms | 367 ms |

As in the Sky View, one long gap brings the average down, and nearly every other frame was on time. Before Landmarks, all six ran at 60 without that gap. A run while other programs kept the computer busy gave from 45 to 60, so close them first.

Reading the City list takes about 30 ms on this computer, once, when the globe first comes near enough. That happened before the 15 seconds.

### Downloads

Gzipped, as the server sends them. "Before" is the last version without Landmarks.

| When | Before | Now | What was added |
|---|---|---|---|
| First load | 678.9 kB | 698.7 kB | 11.4 kB for Landmarks and the quiz, and 8.4 kB for Onboard Cameras |
| Opening the globe | 729.5 kB | 957.1 kB | 219.3 kB of shapes and borders, and the code of the cards |
| Opening the first card there | 0 | 17.9 kB | The facts. The flag and the story are extra |
| Zooming in, searching or opening the list of Landmarks | 0 | 856.7 kB | The City list, once |

### Memory

After clearing up, on a sky with every satellite. Each round opens the Sky View, the Globe View, the Solar System View and a closer look at the Moon, Mars, Saturn or Jupiter.

| Rounds | JavaScript memory | Page nodes | WebGL contexts | Textures, buffers and other graphics objects |
|---|---|---|---|---|
| 0 | 16.0 MB | 790 | 1 | 59 |
| 4 | 24.5 MB | 4,806 | 1 | 55 |
| 8 | 26.1 MB | 4,855 | 1 | 55 |
| 12 | 27.0 MB | 4,906 | 1 | 55 |
| 16 | 26.0 MB | 4,811 | 1 | 55 |
| 20 | 25.1 MB | 4,816 | 1 | 55 |

The first round loads each view's code and maps. After that, nothing builds up.

### 30 minutes of use

The page turned the sky, opened a plane's card, ran the clock forwards and backwards and went round all four views, again and again for 31 minutes. There were no unhandled errors, failed promises or console errors.

| Minutes | JavaScript memory | Page nodes | WebGL contexts | Graphics objects |
|---|---|---|---|---|
| 0 | 12.3 MB | 710 | 1 | 58 |
| 3 | 15.5 MB | 3,868 | 1 | 54 |
| 10 | 16.7 MB | 3,864 | 1 | 54 |
| 19 | 16.9 MB | 3,866 | 1 | 54 |
| 26 | 16.2 MB | 3,870 | 1 | 54 |
| 31 | 17.2 MB | 3,867 | 1 | 54 |

## Measure it again

The sky is the same every time. It is made in [`spikes/recorded-sky.ts`](../spikes/recorded-sky.ts) from a few recorded aircraft and orbits, copied and spread out. No outside service is asked for anything.

```sh
pnpm build && pnpm build:public && pnpm build:performance
pnpm measure
pnpm measure long 30
```

`pnpm measure` takes about six minutes. Leave the computer alone meanwhile. `pnpm measure first-frame`, `frames`, `globe`, `downloads` or `memory` runs one part.

### On a phone

1. Connect the phone to the same network as the computer.
2. Run `pnpm build:performance`, then `pnpm preview:performance --host`.
3. On the phone, open the "Network" address it prints, followed by `/spikes/performance.html`.
4. Turn off low power mode, which halves the frame rate on an iPhone.
5. Tap "Frames for 30 s", and copy the result into the table below. 58 or more is a pass on a 60 Hz screen. "Globe for 30 s" and "Globe close up for 30 s" do the same on the globe.
6. Tap "All views 20 times". The page must not reload or go blank.
7. If there is time, tap "Use it for 30 minutes", and note how warm the phone gets and how much battery it uses (#108).

| Phone | System and browser | Frames a second | Slowest 1% | Views 20 times | 30 minutes |
|---|---|---|---|---|---|
| | | | | | |

If a target is missed, open an issue for it.
