# Product Requirements Document: Gazer

**Tagline:** See everything overhead.
**Author:** Adi
**Status:** Draft v0.4
**Live URL (target):** https://gazer.adrianeyre.co.uk
**Repository:** https://github.com/adrianeyre/gazer (MIT licence)
**Platform:** Web (mobile-first, installable as a PWA), hosted on GitHub Pages, with no server
**Stack:** TypeScript (strict) and React
**Terms:** defined in [GLOSSARY.md](../../GLOSSARY.md)
**Decisions:** recorded in [docs/architectural-decision-record](../architectural-decision-record/)

---

## 1. Overview

Gazer is a live "what's above me right now?" app. It combines three things in one 3D scene:

1. **Aircraft**: live planes overhead, with tap-to-identify cards.
2. **Satellites**: the ISS and thousands of other objects, with pass predictions.
3. **The sky itself**: sun, moon, planets, stars and constellations, positioned for the user's location and time, with detailed 3D models you can fly in to.

The site is a static build served from GitHub Pages, and all the astronomy and orbit maths runs in the browser. There are no accounts, no database and no server-side code. The browser gets live aircraft and orbital data straight from their sources ([ADR-0007](../architectural-decision-record/0007-fetch-live-data-in-the-browser.md)).

Gazer is public, free and non-commercial. It is sized for a small audience, in the order of tens of people at once.

### Vision

Point your phone at the sky and know what everything is. Beautiful enough for stargazers, simple enough for kids to use for plane spotting.

### Goals

1. A smooth, good-looking 3D sky view that works on a mid-range phone.
2. Live aircraft with useful identification (callsign, airline, type, altitude, speed, route where available).
3. Accurate satellite, sun, moon and planet positions computed locally for any time and location.
4. Almost nothing to run: a static site on GitHub Pages, on the free plan, with no server.
5. A joy to explore: fly from the sky view to a detailed planet or the ISS in one tap.

### Non-Goals (v1)

- Accounts, cloud sync or social features.
- A paid tier or advertising.
- Safety-critical or navigation use (see disclaimer in section 12).
- Deep-sky objects, comets and asteroids (possible later).
- Native iOS/Android apps (the PWA covers mobile).
- Worldwide live aircraft.
- Aircraft history or replay.

---

## 2. Target Users

| Persona | Needs |
|---|---|
| **Family plane spotter** | "What's that plane?" in two taps, kid-friendly, fun badges |
| **Casual stargazer** | What is that bright dot? When can I see the ISS tonight? |
| **Astronomy enthusiast** | Accurate positions, constellations, planet detail, time travel |
| **Curious developer** | Open code, clean architecture, interesting data pipeline |

---

## 3. Core Experiences (Views)

### 3.1 Sky View (default)
A first-person view from the user's location looking up at the sky dome.
- Horizon, compass directions and an altitude/azimuth grid (toggleable).
- Aircraft, satellites, sun, moon, planets, stars and constellation lines rendered at their true sky positions.
- Everything Overhead is shown. Satellites, planets and stars that are Overhead but not Visible, such as Jupiter at noon, are styled and labelled differently ([ADR-0006](../architectural-decision-record/0006-show-overhead-mark-visible.md)). Aircraft are not marked either way.
- Drag to look around; on phones, optionally steer by pointing the device (see 4.1). Pinch, scroll or use the zoom buttons, between views 10 and 90 degrees high. Zooming out further goes to the Globe View.
- The ground hides whatever is below the horizon.
- Tapping a constellation zooms in until it fills whatever its card leaves clear. Closing the card zooms back out, unless someone has moved the view since.
- Tap any object, including a constellation, for an info card. A tap up to 26 pixels away counts, the nearest object is chosen, and one drawn on top hides those behind it. A tap on a name picks out what it names. With a keyboard, Enter picks out what is nearest to the middle.

### 3.2 Globe View
A 3D Earth showing the user's location, live aircraft within about 100 nautical miles of the Observer, and satellites with orbit trails and ground tracks.
- One switch moves between the Sky View, the Globe View and the Solar System View. The clock, the filters, the selection and its card stay the same.
- Drag, use the arrow keys, pinch, scroll or press plus and minus. North is always at the top. It opens over the selected aircraft or satellite, or else over the Observer, and "Go to your place" turns back to the Observer.
- Zooming out shows the sun, the moon and the planets around the Earth, each in its true direction but at a squeezed distance. Tapping one flies to it. Zooming out further goes to the Solar System View, and zooming in as far as it goes comes down to the Sky View.
- Day and night follow the clock, with city lights on the night side.
- Aircraft show inside a ring with a radius of 100 nautical miles, around the centre of the Observer's Grid Square. The ring says that planes show only inside it. It is drawn only once that whole area has been asked about, so that an area with no planes is never confused with one nobody has checked. When the clock is Scrubbed, both the aircraft and the ring are hidden.
- Every loaded satellite is at its true height, whether or not it is Overhead. The selected one shows its orbit and its Ground Track for one orbit before the clock's time (dashed) and one after (solid).
- Tapping an aircraft or a satellite opens the same card as in the Sky View. Follow works for any of them, not only those Overhead.
- Only the filters that change the globe are offered. Searching for a star or planet goes to the Sky View, which says where to look for it. Searching for the Earth goes to the Solar System View.

#### Landmarks

The globe also teaches geography. Continents, Countries, Territories and Cities can be picked out to learn about them. Most stories are planned (M7).

- **On the globe:** borders and names are drawn over the satellite picture, and the Landmark under the pointer or picked out lights up. Continents are named from far out, Countries closer in, then Capitals, with a star, and other Cities, with a dot, the largest first, as many as fit. Disputed borders are dashed ([ADR-0009](../architectural-decision-record/0009-countries-by-united-nations-status.md)).
- **Tapping:** an aircraft or satellite wins if the tap is on its mark, then a City's dot or a name, then the Country or continent below. The globe turns and zooms until the Landmark fits beside its card, or jumps there with reduced motion. Closing the card leaves the view there.
- **Country and Territory cards:** flag, Capital, continent, population, area, languages, currency, time zones, local time, highest point and neighbours.
- **City cards:** Country, region, population, height, local time, whether it is day or night, and distance from the Observer.
- **Continent cards:** area, population, number of Countries, largest Country, highest point and longest river.
- **All cards** link to the Landmarks they mention. Population shows its year, except on a City's card, because GeoNames does not say. Anything unknown is left out. There is nothing about politics, leaders, GDP or live weather.
- **Continents:** seven: Africa, Antarctica, Asia, Europe, North America, Oceania and South America. Each Country counts in one, and its card says if it spans two. A continent's card says that some places teach five or six.
- **Stories:** every continent, Country, Territory and Capital has one, and so do about 100 other well-known Cities, in standard and Kid mode wording with sources. Adi reviews all of them before they are published. Other Cities have facts only.
- **Rest of the app:** search finds Landmarks, and shared links can hold one. "See the sky from here" on a card makes it the Observer's place. A list by continent, in the menu while the globe is open, gives the same cards to screen readers and keyboards, and closing a card goes back to it. The menu switches borders, Country names and Cities, all on at first, and "Labels" still hides every name. Landmarks are not Sky Objects, so they are not in "What's overhead" or the Spotted Log.

#### Quiz

"Quiz" is on the Globe View and in its menu. A round has 10 questions about one continent or the whole world, with no timer.

- **Find it:** tap the Country that is named. Tiny Countries have a larger area to tap. It needs sight of the globe, and says so.
- **Name it:** a Country lights up, and there are four names to choose from.
- **Capitals:** choose a Country's Capital from four. Any Capital of a Country with several is right. Israel and Palestine are left out, because which city is their Capital is disputed, and a question needs an answer that is right.
- A wrong answer shows the right one, with a short fact. Names, aircraft and satellites are hidden during a round, and come back however it ends.
- It asks only about Countries and their Capitals. The best score for each quiz stays on the device. A round that is left early does not count, and the scores can be cleared. There are no Badges for it.

### 3.3 Solar System View
A zoomed-out model of the sun, all the planets and the moon on their orbits at the selected time, with a toggle between "to scale" and "readable" scaling. The view switcher calls it "Planets". It needs no place.
- Drag, use the arrow keys, pinch, scroll or press plus and minus. The north of the Earth's orbit is always at the top.
- **Readable** is the default. Distances grow with their logarithm and sizes with a low power of the real ones, so the planets stay in order, larger ones are still larger and nothing touches. A note says that sizes and distances are not real.
- **To scale** uses one true scale for sizes and distances. From far away every planet is then smaller than a pixel, so a ring marks each, and "Go to" flies to any of them.
- "Go to" lists everything in the model, so nobody has to find a dot or use a pointer. Searching for a planet goes to it here too.
- Tapping the sun, the moon or a planet opens the same card as in the Sky View. The Earth, which is not in its own sky, has a short card of its own.
- Zooming in as far as it goes flies to whatever is in the middle.
- With reduced motion, changing the scale and going to a planet happen at once.
- There are no planes or satellites here, so their messages and filters are hidden, and no planes are asked for.

### 3.4 Object Detail View
Tapping the sun, the moon, a planet, a satellite or an aircraft in any view opens its card and flies the camera in until a detailed 3D model fills the screen. Opening its card another way, such as by search, shows a "Fly to" button instead. The card stays open, with facts, distance, size, phase or magnitude, rise and set times, a satellite's next Visible Pass, and what there is to learn (4.2).
- Drag, use the arrow keys, pinch, scroll or press plus and minus to turn it and get closer.
- The light comes from where the sun really is, and the side that faces the Earth is in the middle at first, unless that is mostly dark. A satellite is lit as it is now, and dimly while it is in the Earth's shadow, with the Earth below it as it would look from there.
- NASA's own model shows the ISS, Hubble and a dozen others. The rest are drawn from simple shapes, by name or by kind, and the page says when a model is only typical of its kind.
- An aircraft is a model of its type, flying the way it really does, in the light of that hour, with its lights on at night. The card says whether the model is of that type, of one like it or only of a common plane, and links to photographs of the real one ([ADR-0008](../architectural-decision-record/0008-aircraft-models-under-the-gpl.md)).
- "Back to" returns to the view it was opened from, facing the same way. Zooming out does the same for a satellite or an aircraft. From the sun, the moon or a planet it backs away until every orbit shows.
- With reduced motion it fades in and does not fly.
- Textures and models load only here, and are released on leaving. If one cannot be loaded, a simple version takes its place and a message says so.
- It needs no place, but without one the card leaves out whatever depends on it.

### 3.5 Onboard Cameras

See what a satellite or space station sees now. Three have an Onboard Camera: the ISS has video, and the weather satellites GOES-19 and GOES-18 have their latest picture of the whole Earth.

- **Opening:** a button on the card of each of the three, and "Cameras" in the menu, which lists them all. The list works even when a satellite is not Overhead or not loaded.
- **The window:** it can be moved and resized, and the view behind it stays usable. On a phone it is a bottom sheet. It stays open when the view changes, and closing it stops the video.
- **ISS video:** two streams from NASA with a switch between them, "Inside and outside" and "Looking forward". Only one plays at a time.
- **Before playing:** Gazer's own picture, a play button and a note that YouTube will store data on the device and may show advertisements, with links to YouTube's terms and Google's Privacy Policy. YouTube is not contacted until play is pressed, every time ([ADR-0010](../architectural-decision-record/0010-onboard-cameras-through-youtube.md)). The window also explains that a blue screen means the signal has dropped, that black is usually the night side of the Earth, and that NASA sometimes shows a recording. "Open on YouTube" is always there.
- **GOES pictures:** one that is 678 pixels wide (about 0.4 MB), and a button for 1,808 pixels (about 2.5 MB). It shows when the picture was taken. While the window is open and in view it looks for a new one every 10 minutes, but not when the browser is asked to save data. One over an hour old is marked as old. If no newer one comes, the last stays, with a message. A note says that it is not for forecasting, and that city lights at night are a stored background.
- **Only now:** cameras cannot show another time. When the clock is Scrubbed, the button is replaced by "Cameras only show now" with a way back to live. If the clock is moved while a camera is open, it stops and the window says why. A dialog, such as the menu, covers the window, so it stops the video first.
- **Kid mode:** GOES pictures only. Switching it on stops a video.
- **Red night theme:** the GOES pictures are red and dim. The video cannot be, so a warning about its brightness comes before it plays.
- **Offline:** the window says that cameras need a connection.

---

## 4. Feature Scope

### 4.1 MVP (Milestones 1-3)

- Location: browser geolocation, with a fallback of a bundled list of larger cities or typed coordinates. No online geocoder. The exact location stays on the device.
- Sky View with horizon, compass and drag-to-look controls.
- **Device orientation mode:** point the phone at the sky and the view follows (uses the browser's device orientation APIs, including the permission prompt on iOS). Drag is the fallback, and dragging or an arrow key takes over from the phone. The compass can be corrected by hand by lining up something in the sky, and the correction is remembered on the device. The button shows only on devices with a touchscreen.
- Sun, moon (with correct phase) and the five naked-eye planets positioned accurately.
- Bright-star field and constellation lines with names.
- Live aircraft within 100 km, refreshed every 30 to 60 seconds and moved smoothly in between, with an info card on tap.
- Space stations and the Bright List (about 160 satellites) with positions computed locally.
- Time controls: live now, pause, scrub forward and back, speed up (limits in 6.4).
- Filters: toggle planes, satellites, planets, stars, constellations, labels. The sun, the moon and the compass points always show. The choices are remembered on the device, and the number of planes and satellites Overhead is beside each. Satellites can also be switched by group (5.2).
- Search/jump: "find the ISS", "find Jupiter", "find callsign". It searches only what is already on the device, and finds a satellite by name or by its whole catalogue number. Planes can be found only when the clock is Live.
- Responsive layout, and a red night theme for stargazing.
- CI, and a build ready for GitHub Pages. The site goes live in M6.

### 4.2 Version 1.0 (Milestones 4-6)

- Globe View with live aircraft across a region and satellite orbit trails and ground tracks.
- Solar System View with orbits. Uranus and Neptune arrive with it and then appear in the Sky View too; Neptune is never marked Visible.
- Object Detail View with 3D models and facts. The sun, moon, seven planets and the ISS each have three facts, in standard and Kid mode wording, each with a source.
- "Learn more" on every card: what a planet, satellite, plane, star or constellation is, its story and its numbers, in standard and Kid mode wording, with links to the sources. The words are in `src/text/learn`, and load with the first card.
- Visible Pass predictions for the next 7 days, for space stations and the Bright List ("ISS should be visible tonight at 18:42, peak 62 degrees, NW to SE"), with an add-to-calendar file. No brightness is promised. The Bright List gives hundreds of passes a week, so the list shows 20 at a time and can show only space stations. A satellite's card shows its next pass. Choosing a pass goes to its peak in the Sky View. Passes count from the present even when the clock is Scrubbed, because they are for going outside.
- Full active-satellite catalogue (about 17,000 objects), off by default and downloaded only when switched on, beside its size. The choice is remembered on the device. Switching it off removes the satellites and frees their memory.
- Plane enrichment: airline name and usual route, looked up when a plane is tapped (see 5.5).
- Kid mode: a setting that simplifies cards and wording and enlarges buttons on the same screens. A card keeps every button but has fewer details, and one fact if there are any about the object. The time leaves out the seconds and the zone.
- Spotted Log, stored locally and available to everyone, not only in Kid mode. An "I spotted it" button on the card records an object. It works only when the clock is Live and the object is Overhead; the object need not be Visible, because that is an estimate. Aircraft are logged by type and callsign, and repeat spottings add to a count. The log holds no location, and says that clearing the browser's data removes it. If the browser cannot save a spotting, the app says so and does not show it as logged.
- Eight Badges, each awarded once: first plane, 10 different planes, 5 aircraft types, a helicopter, the ISS, the moon, all five naked-eye planets, and 5 constellations. Deleting an entry from the log does not take a Badge away. Each is a medal modelled in 3D, in colour once it is earned, and grey and dim until then.
- PWA: installable, works offline after one visit, using the last downloaded orbital data (planes need a connection). A new version waits until someone chooses "Update now" or has closed every tab. The maps of the Globe View, the city list and the textures and model of the Object Detail View are kept once they have been used, and not before.
- Shareable links that restore view, time and selected object or Landmark. They never include a location, and so leave out which way the view faces and what the globe is turned to: with a time and an object, the first would be enough to work out the place, and the globe starts turned to it. A link to a plane gives away that it was near the sender, so the app warns about that before it is shared. A damaged or old link opens the usual view with a message. The recipient sees the object from their own location, and the app says so if it is not Overhead there.
- "What's overhead": everything Overhead as a list, for screen readers and anyone who prefers words. It is grouped by type, follows the filters, gives each object's direction, height and whether it is Visible, and opens the same cards. It refreshes every 5 seconds without moving what is being read or announcing it.
- Settings, in the menu: mode (system, light or dark), one of six themes, the red night theme, units (metric/imperial), label density, Kid mode, reduced motion and performance mode, all remembered on the device and reset together with the filters. Each value shows in the chosen units only. Every word on the screen is in `src/text`, ready for another language.
- Landmarks on the globe, and a geography quiz (3.2, M7).
- Onboard Cameras on the ISS and two weather satellites (3.5, M8). They do not hold up version 1.0.

### 4.3 Later

- Meteor shower and eclipse calendar, ISS "overhead now" notifications.
- Deep-sky objects (Messier catalogue), comets.
- AR camera overlay.
- Showing aircraft from the user's own home ADS-B receiver.

---

## 5. Data Sources and Refresh Strategy

Each source sits behind a provider interface so it can be swapped or failed over. The browser fetches aircraft, orbital data and the route lookup in 5.5 directly; everything else is computed locally or shipped with the site.

### 5.1 Aircraft (live, straight from the source)

Checked on 2026-12-29 ([results](../spikes/sources-from-a-browser.md)):

| Source | Role | Findings |
|---|---|---|
| **AvioADSB** | Used | Allows browser requests with no key. Per visitor's network: 1 request per 10 seconds and 100 a day, within 100 nautical miles of a point. "Personal projects, education and research", so whether a public site counts is still to be confirmed. Data is CC BY-NC 4.0, with a credit and link. |
| **FlyItalyADSB** | Possible backup | Appears to allow browser requests, but needs a free key, which anyone could copy from a public page. 30 requests a minute and 300,000 a month per key. |
| **airplanes.live** | Not used | Allows browser requests, but only with a key. The plans found start at $25 a month. |
| **adsb.lol, adsb.fi** | Not used | No CORS header, so a browser cannot use them. |
| **OpenSky Network** | Not used | CORS allows only its own site. |

Requirements:
- The browser polls every 30 seconds for the first 10 minutes, then every 60 seconds. That is about 90 minutes a day before the 100 requests run out. It polls only while the tab is visible, the clock is Live and the Sky View or the Globe View is open. Hiding the tab does not start the first 10 minutes again, but a reload does. The times are settings in one place, `src/data/aircraft/aircraft-settings.ts`.
- The browser sends the centre of the Grid Square containing the Observer, never the exact position ([ADR-0004](../architectural-decision-record/0004-send-grid-square-not-location.md)). It asks for a radius wide enough to cover 100 km from anywhere in the square (Sky View) or for 100 nautical miles, the most allowed without a key (Globe View), and trims the Sky View result itself. Only the range of the open view is asked for. Going back from the Globe View to the Sky View does not cost a request, because the wider range covers the other.
- No API key is put in the site.
- Interpolate and dead-reckon positions between polls so planes glide smoothly. An airliner covers up to 15 km in a minute, so a turning plane may still shift when an update arrives. It then takes 5 seconds to move to its new place. A plane with no update for 150 seconds fades out.
- Honour `Retry-After`, and back off exponentially on errors or 429s.
- Show a clear "planes delayed/unavailable" status instead of silent failure. "Delayed" means that a request failed and the last update is over 75 seconds old. When the day's requests are used up, planes disappear and the message says when they return. The rest of the sky keeps working.
- **Quota is the main limit.** Each visitor uses their own network's quota, so more visitors do not use it up for each other, but people on one network share it.
- **Permission is still to be confirmed.** AvioADSB's terms forbid getting round limits by "distributing requests across networks", so ask whether visitors each using their own quota is acceptable. The owner put planes on the public site on 2026-12-30, before an answer ([ADR-0007](../architectural-decision-record/0007-fetch-live-data-in-the-browser.md)). One setting, `hasPlanes` in `src/data/public-site.ts`, takes them off again if AvioADSB objects. A notice says once whose the planes are and that they run out each day. Routes have their own, `hasRoutes` (5.5).

### 5.2 Satellites (straight from CelesTrak, kept for 2 hours)

- **Source:** CelesTrak GP data as CSV, which supports 6-digit catalogue numbers. The old TLE format does not. CelesTrak allows browser requests from any site.
- **Groups:** space stations and the Bright List (CelesTrak's `stations` and `visual` groups, about 25 KB together) load by default. A satellite in both is listed once, with its newest orbit. CelesTrak also lists each module and docked ship of a space station, with exactly the station's orbit, and these are left out. The full catalogue (`active`) loads only when switched on. It downloads 2.6 MB, because CelesTrak does not compress it. Its satellites that are not on the Bright List are never Visible.
- **Filter groups:** space stations, Starlink, navigation, weather and other. Each satellite is in exactly one, and its name decides which, so there is nothing more to download. Navigation means GPS, GLONASS, Galileo, BeiDou, QZSS and NavIC, and not communications satellites that also carry a navigation signal. Weather means the families in CelesTrak's own weather group, with Tomorrow.io's satellites and the Arctic Weather Satellite. Rockets and pieces are always “other”. The rules are in `src/data/satellites/satellite-kind.ts`.
- **Refresh:** the browser fetches a group when it is needed and keeps it for at least 2 hours, including after a reload. This matches CelesTrak's update cycle and usage policy. There is no scheduled job ([ADR-0003](../architectural-decision-record/0003-on-demand-orbital-data.md)).
- **Errors:** after an error, wait at least 15 minutes before asking again, including after a reload, because CelesTrak blocks addresses that ignore errors. Repeated errors double the wait, up to 2 hours. Use the last download meanwhile. CelesTrak also refuses a second download of the full catalogue from one address within 2 hours, so people on the same network may be refused it.
- **Fallback copy:** each deploy publishes a copy of the default groups with the site, fetched from CelesTrak, or from the live site if CelesTrak cannot be reached. `pnpm copy-orbital-data` makes it before the build, and fails if neither has it. The deploy then goes on without one. It is used only when there is no download to use.
- **Validation:** reject a response with too few records or malformed rows.
- **Compute:** satellite.js (SGP4) in a Web Worker propagates all objects, converting to the Observer's sky coordinates at a throttled rate. The full catalogue takes too long for one update on a phone, so it is updated in slices of 2,000 ([spike](../spikes/iss-in-a-worker.md)). The default satellites are a slice of their own, which comes first. The worker sends rows of numbers and not objects, because the page reads every satellite in every frame. The worker finds positions 5 seconds apart, or further apart when the clock runs fast, and the page draws a smooth curve between them.
- **Staleness handling:** warn when the data is more than 48 hours old. Hide satellites when the clock is more than 7 days from their data, and say so. Ages count from the download from CelesTrak, even for the published copy. The orbits in it are up to about a day older. If one group is much older than the other, only its satellites are hidden.

### 5.3 Sun, Moon and Planets (computed locally)

- **astronomy-engine** (TypeScript/JS) for positions, moon phase, rise/set times, distances and apparent magnitude.
- No network needed; accurate for any date and location.

### 5.4 Stars and Constellations (static assets)

- Stars to magnitude 6.5 from the HYG database, which combines Hipparcos and the Yale Bright Star Catalogue. `pnpm convert-stars` turns it into a compact binary file of about 70 kB, which is kept in the repository and built into the site's code.
- Lines and names for the 88 constellations from d3-celestial, prepared by the same script. Each has the International Astronomical Union's three letters as its identity.
- Names for the 100 brightest stars that have one.
- Names of stars and constellations, constellation lines and the grid can each be switched off.

### 5.5 Visual Assets and Metadata

- Planet, moon and sun textures from Solar System Scope (CC BY 4.0, credit required), which are based on NASA's data. Those of the planets that are hardest to see up close are partly imagined, and Neptune is a deeper blue than in reality. The Earth close up has its clouds and city lights too. The relief of the Moon, Mars and Mercury is made from the heights that LOLA, MOLA and MESSENGER measured, 5 times steeper than in reality. Track every asset's licence in `/docs/ATTRIBUTION.md`.
- 3D models from NASA's 3D Resources: the ISS, cut down from 96 MB to 2.6 MB, or 5.3 MB for large screens, and 13 others of 0.1 to 1.8 MB. `scripts/convert-object-detail.sh` makes them. The rest are drawn by `src/scene/detail/build-satellite.ts`.
- Facts about the sun, moon, planets and ISS in `src/text/facts.ts`, each with NASA's page as its source.
- Aircraft type silhouettes or a small set of generic models (narrowbody, widebody, regional, light, helicopter).
- City list for choosing a location by hand: about 32,000 places from GeoNames with 15,000 people or more, or that are capitals (CC BY 4.0). Each has its population, time zone and whether it is a Capital. It is about 0.86 MB gzipped, and downloads only when someone chooses a place by hand, types in the search, opens the list of Landmarks, opens a shared link to a City, or zooms in far enough on the globe to see Cities. It needs a connection the first time, and is then kept.
- Aircraft route and airline lookup: **adsbdb**, called directly by the browser when a plane is tapped. It allows browser requests, needs no key and receives only the callsign. Label the route "Usual route", because it is looked up by callsign and may not match today's flight. Each callsign is looked up once until the page is reloaded, and if nothing is found the card leaves the lines out.
  - **Terms:** adsbdb has no terms of use beyond its limit of 512 requests a minute for each network. Its routes "may not be copied, published, or incorporated into other databases" without David J Taylor's permission. Its owner is [replacing them](https://github.com/mrjackwills/adsbdb/issues/115#issuecomment-7060410520) so that "anyone can do anything with the data served". Keep the lookup off the public site until that has happened or permission is given (#73).
  - **Backup:** [VRS standing data](https://github.com/vradarserver/standing-data) is in the public domain (CC0), and a browser can get one callsign at a time from [adsb.lol's copy](https://github.com/adsblol/vrs-standing-data). It gives the airline only as a code, so names would come from a second file.

### 5.6 Landmarks (static assets)

Everything ships with the site, so picking a Landmark tells nobody and works offline once loaded. It loads when the Globe View first needs it.

- **Shapes and borders:** Natural Earth at 1:50 million (public domain), 273 KB packed (222 KB gzipped).
- **Cities:** the GeoNames list in 5.5. Which of them are Capitals comes from the facts above, because GeoNames marks some that are not and leaves out some that are.
- **Flags:** a picture for each, loaded when its card opens. A Country has the flag that the United Nations flies. A Territory has its own only if that is official and not disputed.
- **Country facts:** Wikidata (CC0), with gaps filled and mistakes corrected by hand from official sources, 18 KB gzipped. A test fails if a Country lacks a fact that its card needs.
- **Stories:** in `src/text/stories`, in Gazer's own words, with links to their sources, which are nearly all Wikipedia articles. Each continent has a file, at most 47 KB gzipped, that loads when the card of a Landmark there first opens. A test fails if a continent, Country, Territory or Capital has none.

### 5.7 Onboard Cameras (live)

Checked on 2026-12-29:

| Source | What it shows | Findings |
|---|---|---|
| **NASA on YouTube**, `-7rurBIgjgw` | Inside the ISS while the crew is on duty, otherwise the Earth | Live, and may be embedded. Blue when the signal drops. |
| **NASA on YouTube**, `1NnJYU17ulc` | Forward from the outside of the Harmony module | Live, and may be embedded. Sometimes repeats a recording, and says so. |
| **NOAA STAR**, GOES-19 and GOES-18 | The whole Earth in colour, about every 10 minutes | Allows browser requests with no key. For information only, watched from Monday to Friday, and may stop without notice. Asks for the credit "CIRA/NOAA". [Free to use](https://www.star.nesdis.noaa.gov/star/productdisclaimer.php) with credit to NOAA/NESDIS STAR. |
| **Sen on YouTube** | 4K video from the ISS | Not used. No terms for embedding were found, so it needs Sen's permission. |

- Use the address of each stream. NASA's general "live" address may show a different broadcast.
- No live video was found from any other satellite.
- NOAA keeps each GOES picture for 10 days, under the time of its scan, and publishes nearly all of them 14 to 16 minutes after that. Gazer asks for them by that name, so it knows when each was taken without reading anything but the picture.
- The addresses are in one file, `src/data/cameras/addresses.ts`. A scheduled GitHub workflow checks them and opens an issue when one stops working. It can run only once the repository is public.
- GOES-19 (60133) and GOES-18 (51850) are not in the satellite groups that load by default, only in the full catalogue. The menu must not download that catalogue to show a picture.

---

## 6. Technical Architecture

### 6.1 Stack

| Concern | Choice | Notes |
|---|---|---|
| Language | TypeScript (strict) | Shared types across data, maths and UI |
| UI framework | React | Standard components for HUD, panels, dialogs |
| 3D | three.js via **React Three Fiber** and **drei** | Declarative scene, camera controls, helpers, HTML overlays for labels |
| Build | Vite | Fast builds, code splitting, worker support |
| State | Zustand | Small global store for settings, selection, time, filters |
| Data fetching | Gazer's own code in `src/data` | The limits on asking must survive a reload and be shared between tabs, which TanStack Query does not do |
| Workers | Web Workers (Comlink optional) | Satellite propagation off the main thread |
| Astronomy | astronomy-engine | Sun, moon and planets |
| Satellites | satellite.js | SGP4 propagation from GP/OMM data |
| Time zone of a place | @photostructure/tz-lookup | About 28 kB. The larger, exact maps are for servers |
| True north | magvar | World Magnetic Model, for phone compasses. The present model ends with 2029, so update it then |
| PWA | vite-plugin-pwa (Workbox) | Offline shell and cached orbital data |
| Styling | Tailwind CSS | Mobile-first, dark theme, red night mode |
| Testing | Vitest, React Testing Library, Playwright | Mostly fast unit tests, plus one browser smoke test |
| Lint/format | oxlint, Prettier, `tsc` | Enforced in CI. oxlint replaces ESLint because typescript-eslint does not support TypeScript 7 yet |
| Package manager | pnpm | |
| Site hosting | GitHub Pages + custom domain | `gazer.adrianeyre.co.uk` |

Use the latest version of every tool, checked when the project is scaffolded.

### 6.2 Hosting and Domain

- **Site:** GitHub Pages, deployed from `adrianeyre/gazer` with GitHub Actions (`actions/deploy-pages`) ([ADR-0002](../architectural-decision-record/0002-github-pages-site-vercel-proxy.md)). There is no other host ([ADR-0007](../architectural-decision-record/0007-fetch-live-data-in-the-browser.md)).
- **Going live:** the repository becomes public when coding ends, and the site is published then (M6). Until then the site runs locally. Device orientation needs HTTPS, so testing on a phone uses `pnpm dev:phone`, a local HTTPS server ([steps](../../CONTRIBUTING.md#try-it-on-a-phone)).
- **Custom domain:** set `gazer.adrianeyre.co.uk` in the repository's Pages settings, enable "Enforce HTTPS", and create a DNS `CNAME` record for `gazer` pointing at `adrianeyre.github.io`.
- **Vite `base`** is `/` because of the custom domain.
- **Shareable links** hold their state in the hash or query string, because Pages has no server-side rewrites.

### 6.3 Proposed Structure

```
/src
  /app            # App shell, routing, providers
  /scene          # R3F components: SkyDome, Stars, Constellations, Planes, Satellites, Planets, Globe
  /astro          # Wrappers around astronomy-engine, coordinate transforms, time utilities
  /data
    /aircraft     # Provider interface, AvioADSB client, polling, interpolation, route lookup
    /satellites   # Loader, worker, propagation, pass prediction
    /earth        # Maps and coastlines for the Globe View
    /catalogs     # Stars and constellations loaders
  /workers        # Satellite propagation worker
    /spotted      # Rules of the Spotted Log and the Badges
    /detail       # Textures, relief and satellite models for the Object Detail View
  /text           # Everything the site says, and the facts
  /ui             # HUD, info cards, filters, time controls, settings, sharing, onboarding, the list of what is Overhead, credits, the footer and its policies
  /store          # Zustand stores
  pwa.ts          # Offline use and new versions
/e2e              # Browser smoke tests of the local and public builds
/spikes           # Development pages: live data, phone sensors, performance
/scripts          # Build-time: Content Security Policy, copy fallback orbital data, convert star catalogue, city list and coastlines, optimise textures
/public           # Textures, models, icons
/docs             # ATTRIBUTION.md, PRD, architectural decision records
/.github/workflows
```

Each folder is added with its first file.

### 6.4 Coordinate Systems and Maths

- **Observer frame:** convert everything into a local East-North-Up (ENU) frame, then to azimuth/elevation, and place objects on a sky dome (direction plus a display distance for visibility).
- **Observer's height:** from the device if it knows, or from the city list. Typed coordinates count as sea level.
- **Aircraft:** geodetic (lat, lon, altitude) to ENU relative to the observer. Account for Earth curvature for distant aircraft. The height is the one measured by satellite if the source gives it, or else the one by air pressure, which can be a few hundred metres out as the weather changes. An aircraft with no known height is left out.
- **Satellites:** SGP4 gives ECI positions; convert to ECEF using sidereal time, then to topocentric ENU.
- **Planets, sun, moon:** astronomy-engine provides equatorial or horizontal coordinates for the observer and time.
- **Stars:** J2000 RA/Dec, corrected for the slow wobble of the Earth's axis (up to 1.4 degrees a century), then rotated by local sidereal time.
- **Refraction:** the air's bending of light is ignored. It lifts objects by about half a degree at the horizon and much less higher up.
- **Pointing a phone:** phones measure from magnetic north. The World Magnetic Model gives the angle to true north at the Observer's place, for the present date whatever the clock says. Without a place, or with one far from where the phone is, that angle is missing or wrong. The compass itself is usually out by several degrees, and more near metal, which is what the correction by hand is for. An iPhone's compass is separate from its other angles and only slowly corrects them. `src/scene/phone-direction.ts` explains how.
- **Time limits:** the clock runs from the start of 1900 to the end of 2100, in UTC, for the sun, moon, planets and stars. Satellites appear only within 7 days of their orbital data. Aircraft appear only when the clock is Live ([ADR-0005](../architectural-decision-record/0005-aircraft-only-on-live-clock.md)). Say why when something is hidden.
- **Visible:** computed from the sun's elevation, the object's magnitude and, for satellites, whether they are sunlit and on the Bright List or a space station. The faintest magnitude that shows goes from -5 with the sun up, which leaves only the sun and moon, to 6.5 with the sun 18 degrees below the horizon. By day, a moon within about 15 degrees of the sun is too thin and faint to count. The limits are beside the rule in `src/astro/visibility.ts`. Cloud, moonlight and street lights are ignored.
- **Rise and set times:** like published ones, they are for the object's top edge and allow for the air's bending of light. The sky's own positions ignore it, so the two can differ by a few minutes.
- **Time zone:** the clock, the cards and the Visible Passes use the time zone of the Observer's place, with its name. It is the device's own if the device gave the place, and otherwise is looked up from the coordinates on the device, with a small map that can be wrong near a border. Without a place, times are in the device's zone. So are messages about downloads, such as when planes return.
- **Visible Pass:** the satellite is sunlit, the sun is at least 6 degrees below the horizon, and the pass peaks at 10 degrees or higher. Only the part of the crossing when all of that is true counts, from the horizon up, so the peak is the highest point in that part, and a pass ends early if the satellite enters the Earth's shadow. Times agree with Skyfield to within 5 seconds, from the same orbital data. The worker looks at one satellite at a time, and skips most of each orbit, so that it can keep the sky moving in between. Predictions stop 7 days after the orbital data was downloaded, and the app then says how many days it can look ahead.
- **Calendar file:** one Visible Pass, in UTC so that any calendar shows it in its own time zone. Its times are to the nearest minute and its directions to a compass point, because exact ones would give away where the Observer is.
- **Time:** a single clock service (Live or Scrubbed) drives everything; all maths takes a `Date` input so it is testable and the time scrubber is free.
- Keep these as pure, unit-tested functions independent of React.

### 6.5 Rendering Approach

- **Stars:** one `Points` geometry with per-star magnitude and colour attributes, which the shader turns into a size.
- **Constellations:** one `LineSegments` geometry, with names as HTML over the canvas. A line stops just short of its stars.
- **Names on the sky:** a name moves aside or is left out rather than cover another name, a planet, the sun or the moon. Constellations come before stars, and brighter stars before fainter.
- **Aircraft:** outlines seen from above, all in one `Points` geometry, each turned to the way it is flying across the sky. There are [shapes](../aircraft-outlines.svg) for narrowbody, widebody, regional (with business jets), light aircraft and helicopters, one for unknown types, and a dot when the direction is unknown. They are larger than life, so that they are clear on a phone. The nearest 12 within 30 km, and the selected one, have labels. The setting for labels changes how many. Its numbers are in `src/scene/label-density.ts`.
- **Satellites:** green markers with a body and two panels, all in one `Points` geometry, so they differ from aircraft in shape as well as colour. The ISS has a shape of its own and is the largest, and Tiangong comes next. Satellites that are not on the Bright List are the smallest, because the full catalogue puts about 1,000 Overhead. Only space stations and the selected satellite have labels, unless the setting for labels is "Many".
- **Planets, moon, sun:** in the Sky View, planets are small coloured markers, larger when brighter, and Saturn's has rings. The moon is a sphere whose phase comes from lighting it with the real sun direction, and the sun has a glow. The sun and moon are at least 32 pixels across, so larger than life until zoomed in, but never so large that they touch without a real eclipse. Textured spheres are only in the Object Detail View.
- **Not Visible:** planets, stars and the moon become hollow rings, and satellites become outlines, so the difference does not depend on colour. A constellation line is dashed until both of its stars are Visible. Names of stars and constellations are dimmer while what they name is not Visible. The labels of planets, the moon and satellites say why, such as "Hidden by daylight".
- **Globe:** the Earth is a 2K day map and a 2K night map from NASA, on the WGS84 shape and lit from where the Sun is overhead. Close up, the maps are blurred and dimmed into a backdrop, and Natural Earth's coastlines keep it sharp. The maps and coastlines, about 0.75 MB, load when the view opens and are released when it closes. Satellites are smaller than in the Sky View and never hollow, because whether the Observer can see them does not matter from space. Those that are not on the Bright List are dots, or thousands of them would hide the Earth. The Earth hides what is behind it.
- **Solar System View:** plain lit spheres, with the light coming from the sun, and the rings of Saturn, Uranus, Neptune and Jupiter at their true tilt. An orbit is the ellipse that the planet would follow if only the sun pulled on it, worked out from its position and speed, so it always goes exactly through the planet. Whatever the view is centred on is at the centre of the scene, because a graphics card's numbers are too coarse to place a planet to scale far from there.
- **Trails:** the worker finds the selected satellite's path for one and a half orbits each side of a time, with a point every 2 degrees or less, so the page can keep drawing one orbit each side while it waits for the next. At a day a second, a satellite goes round too fast to follow, so its trail shows but the satellites do not.
- **Detail view:** textures and the model load when the view opens, a small picture before a sharper one. A planet spins about its real axis, checked against JPL Horizons, so the side towards the camera is the real one. Clouds on the giant planets move in ways that no map can show, so their markings are only typical. Saturn's rings are a picture. Those of Jupiter, Uranus and Neptune are drawn by a shader, each at its real distance and width, but at least a pixel wide and far brighter than they are, or nobody would see them. A satellite keeps the same side to the Earth.
- **Atmosphere:** simple sky gradient that responds to sun elevation (day, golden hour, twilight, night), with stars fading in by darkness: each of the brighter ones turns from a faint ring into a dot as it becomes Visible, the brightest first, and then grows brighter. Fainter ones appear only once they are Visible, because thousands of rings would fill the daytime sky.
- **Level of detail:** hide fainter stars and star names at wide fields of view, except for stars that a constellation line needs. The limits are in `src/scene/star-looks.ts`; cull aircraft below the horizon.
- **Textures:** WebP, 2K by default, with 4K and 8K only in the Object Detail View. Most devices get 4K. 8K, where there is one, is for those with a mouse, a graphics card that takes it, and 8 GB of memory or no word of how much. A device with less than 4 GB, or that is saving data or the battery, stays at 2K. `src/scene/detail/detail-files.ts` has the rules. KTX2 would use less graphics memory, but only one object shows at a time, and its decoder would add about 0.5 MB to the first download of one.
- **Performance mode:** at most 30 frames a second, one dot for each pixel of the page, stars to magnitude 4.5, and at most 100 of the satellites that are not on the Bright List. The selected object always shows.

### 6.6 Performance Targets

| Metric | Target |
|---|---|
| Frame rate | 60 FPS on a recent phone for Sky View with up to 300 aircraft and a few thousand satellites visible |
| Globe | At least 58 FPS on the computer in the results, with borders, names and Cities on |
| Worker propagation | Under 8 ms for the default satellites in one update, and for each slice of the full catalogue |
| Initial load | Under 3 s on 4G for first interactive frame; core bundle under about 1.5 MB gzipped (textures lazy-loaded) |
| Landmarks | Borders and country facts add at most 0.6 MB to opening the globe. The City list loads only when it is needed |
| Battery | Performance mode that caps frame rate at 30 FPS and reduces object counts |
| Memory | Stay comfortably within mobile browser limits; dispose of textures and geometry on view change |

`pnpm measure` checks these on a sky made from recorded data. The [results](../performance.md) say which devices were used. The app suggests performance mode once if a view stays under 25 FPS for 10 seconds while something moves. A hidden tab draws nothing.

### 6.7 Privacy and Security

- The exact location is used only in the browser and never leaves the device. AvioADSB receives only the centre of a Grid Square about 25 km wide. The Privacy Policy explains this and the route lookup. It also says that GitHub, AvioADSB, CelesTrak and adsbdb can see visitors' IP addresses, so AvioADSB can link an address to a Grid Square.
- No analytics by default. If added later, use privacy-friendly, cookie-less analytics with an opt-out.
- Strict Content Security Policy, allowing only the site, AvioADSB, CelesTrak and adsbdb; no third-party scripts, fonts or analytics. Each build adds it as a meta tag, because GitHub Pages cannot send headers, and leaves out any source that build does not use. The rules are in `scripts/content-security-policy.ts`, and the smoke tests fail if anything is refused.
- Onboard Cameras add two things to that policy: frames from `www.youtube-nocookie.com`, and pictures from `cdn.star.nesdis.noaa.gov`. The page tells other sites nothing about where a request came from, except that YouTube's player gets Gazer's web address, because it does not play without one. The Privacy and Cookie Policies say what YouTube and NOAA can see and what YouTube stores ([ADR-0010](../architectural-decision-record/0010-onboard-cameras-through-youtube.md)).
- A meta tag cannot stop other sites from putting Gazer in a frame (`frame-ancestors`), send reports, or use `sandbox`. The policy also does not reach inside the workers, which take theirs from headers. Only a host that sends headers could add these, or `X-Content-Type-Options`.
- Subresource handling: pin dependency versions, enable Dependabot, and run `pnpm audit` weekly.

---

## 7. UX and Visual Design

- **Mobile-first layout:** full-screen 3D canvas with a minimal HUD. A bottom sheet for info cards and for the menu.
- **Core HUD:** current time (with a "Live" indicator), location name, compass heading, view switcher, search, and one menu at the top right for everything else. It opens in the middle, with a list of what is in it on the left: "What's overhead", the Spotted Log and sharing, which open pages of their own, and then the filters, the settings and the pages about the site. On a phone, the list has only the pages, and the rest follows below it.
- **Footer:** always in view, below the picture: "Website design" (the code on GitHub), the version, which opens the changelog, and the Privacy Policy, Terms and Conditions, Cookie Policy and accessibility statement. All but the first open a dialog.
- **Dialogs:** all the same: a header with the title and a cross, a body that scrolls if it must, and a footer with the buttons. The header and the footer always stay in view.
- **Themes:** Midnight, Aurora, Nebula, Solstice, Mars and Eclipse, each in light and dark. Every one meets WCAG AA. They colour the controls and never the sky. [Look and feel](../design.md) says how they work.
- **Info cards:**
  - Plane: callsign, airline, aircraft type, altitude, speed, heading, usual route if known, distance and bearing from you, "follow" button.
  - Satellite: name, purpose, altitude, speed, next Visible Pass, "follow" and "Fly to" buttons.
  - Planet/moon/sun: "Fly to" button, phase or magnitude, rise/set, distance.
- **Following:** the view keeps the object in the middle until someone drags, presses an arrow key or points the phone. If the object sets or disappears, following stops with a short message.
- **Time controls:** a scrubber through the day, a date, play, pause, speeds up to a day each second in both directions and a "Back to live" button. At the start of 1900 or the end of 2100 the clock stops and says why. When Scrubbed, aircraft are hidden with a "Planes are live only" note.
- **Night mode:** a red theme preserves night vision. It keeps only the red of the 3D sky, and dims that. Its text has a little green and blue, because pure red cannot be both dim and clear enough to read (WCAG AA). The colours are in `src/index.css`. The browser's own calendar and a phone's keyboard cannot be made red.
- **Onboarding:** a short first-run tour of three steps (set a place, point at the sky, tap an object). Each can be skipped, and the settings show it again. The browser asks for the location or the motion sensors only when a button in the step about it is pressed. Someone who already has a place does not see it.
- **Kid mode:** a setting, not separate screens: larger buttons, simpler language and fun facts.
- **Spotted Log:** available in every mode.
- **Accessibility:** keyboard navigation for desktop, screen-reader-friendly object list as an alternative to the 3D view, reduced-motion setting, colour-blind-safe palettes, scalable text, sufficient contrast.
- **Empty and error states:** friendly messages for denied location, offline, planes unavailable, the day's requests used up, orbital data old or missing, and a picture that WebGL cannot draw. Each says what still works and what to do next. One failure never affects the other sources. Messages replace each other instead of piling up.
- **About and credits:** reached from the settings, and available offline, like the policies in the footer. The credits are read from `docs/ATTRIBUTION.md`, so the two cannot differ. The notices of the open-source packages are in a file that each build makes.
- The [accessibility results](../accessibility.md) say what was checked and how.

---

## 8. CI/CD and Operations

### 8.1 Workflows

1. **`ci.yml`** (on PR): lint, format check, type-check, unit tests in 2 parts, bundle-size check, and the Playwright smoke tests of both builds in 4 parts. `checks.yml` runs each on a machine of its own at the same time, and a last job, `check`, sums them up. Target: under 5 minutes.
2. **`release.yml`** (on push to main or by hand): the same checks without the browser, at the same time, and then semantic-release, which chooses the version from the Conventional Commits, updates `package.json` and `CHANGELOG.md`, tags them and publishes a GitHub release ([how](../releases.md)). It does nothing until the repository is public. It then calls the next.
3. **`deploy.yml`** (from `release.yml` or by hand): copy the fallback orbital data, make the public build and deploy it to Pages. It does nothing until the repository is public and its variable `DEPLOY_SITE` is `true` ([launch steps](../launch.md)). From the merge to the live site should take about 5 minutes.
4. **Dependabot**, plus a weekly `pnpm audit`.

### 8.2 Observability

- Client-side error boundary with a friendly fallback.
- A status panel in the app, opened from the line about planes under the place name. It shows the aircraft source, the requests left today, the last successful update and when the orbital data was downloaded.
- Optional opt-in error reporting later.

---

## 9. Testing and Quality

Most of the effort goes into fast unit tests, and CI stays under 5 minutes.

- **Maths tests:** compare astronomy and coordinate functions with known reference values (moon phase on a known date, a known ISS pass, a known planet position), with tolerances. Include coordinate round-trips.
- **Rule tests:** Visible, Visible Pass, the time limits, and the Grid Square never revealing the exact position.
- **Data source tests:** recorded responses covering failure, 429, malformed data, the daily limit, keeping downloads and error back-off.
- **Interpolation tests:** dead-reckoning stays within expected error against recorded tracks.
- **A browser smoke test (Playwright):** loads the site with a mock location and mocked data, taps an object, opens its card, scrubs time, opens the Globe View and the Solar System View, lists the Visible Passes and loads the full catalogue. A second part spots a plane, changes the units, flies to Saturn and back, follows a shared link, and opens the production build without a connection. A third checks the list of what is Overhead, contrast, very large text and a lost WebGL context. The last ones open everything in the footer and check the contrast of every theme. They are in `e2e/smoke.spec.ts`. `e2e/public.spec.ts` checks the public build, without planes, from a shared link and offline. All of them fail on an unhandled error, a request to anywhere unexpected, or anything the Content Security Policy refuses.
- **By hand:** at least one real iPhone and one real Android phone, before each milestone from M2 closes. If neither is low-end, use browser CPU throttling and record that no low-end phone was tested.

There are no automated screenshot comparisons.

---

## 10. Milestones and Acceptance Criteria

The MVP is M1 to M3. Until M6 the site runs locally.

### M1: Foundation and Spikes
- Vite + React + TypeScript + R3F scaffold and CI.
- Ask AvioADSB whether a public, non-commercial site may use its API, and FlyItalyADSB whether a key may sit in a public page.
- Spike: find which sources a browser can call directly, then fetch both from the browser. The final source and polling rate depend on the replies, so they may be settled later, but before launch.
- Spike: load CelesTrak data and propagate the ISS with satellite.js in a worker.
- **Done when:** the site running locally gets real aircraft and orbital data with no server, and both spikes have a written outcome.

### M2: The Sky
- Location handling, clock service, sky dome and horizon with compass.
- Device orientation mode, with a manual offset and drag as the fallback.
- Sun, moon (with phase) and planets positioned for the Observer.
- Star field and constellation lines with labels.
- Overhead and Visible styling.
- **Done when:** the sky for a known place and time matches a reference planetarium app within a degree, with the moon phase correct, and pointing a real iPhone and Android phone at the moon shows the moon.

### M3: Things That Fly
- Live aircraft with interpolation, info cards and clear messages when they are missing.
- Space stations and the Bright List, with positions from the worker.
- Time scrubbing for satellites, planets and sky; aircraft hidden when Scrubbed.
- Filters, search and the red night theme.
- **Done when:** you can stand in the garden, see a real plane in the right place in the Sky View and identify it from the card; the ISS appears where it should.

### M4: Globe and Satellite Depth
- Globe View with regional aircraft, satellite trails and ground tracks.
- Full satellite catalogue on request, with groups.
- Visible Pass predictions and calendar export.
- Airline and usual route from adsbdb. It stays off the public site until its terms allow it (see 5.5).
- **Done when:** ISS Visible Pass times match a trusted source to within a minute.

### M5: Explore and Delight
- Solar System View and Object Detail View with 3D models and facts.
- Kid mode and the Spotted Log.
- **Done when:** a child can tap a planet, fly to it and read a fact.

### M6: Polish and Launch
- PWA with offline orbital data, settings, shareable links, onboarding, accessibility pass, performance mode.
- Attribution page, privacy note, error handling for every data failure mode.
- Cross-browser and device testing; performance and battery pass.
- Make `adrianeyre/gazer` public, then set up Pages, DNS and HTTPS.
- **Done when:** v1.0 is live at https://gazer.adrianeyre.co.uk with a changelog, meeting the performance targets in 6.6, and aircraft load from the live site.

### M7: Geography
In this order:

1. Borders, names and highlights, with Country, Territory and continent cards and their facts.
2. Cities that appear on zooming in, with cards, search, shared links and "See the sky from here".
3. The list of Landmarks.
4. The quiz, which needs only the first step.
5. Stories in standard and Kid mode wording, with a file for each continent.

**Done when:** a child can find a Country, read about it and finish a round of the quiz without help.

### M8: Onboard Cameras

It does not hold up version 1.0, and needs nothing from M7. In this order:

1. Terms of reuse and credits, and the window.
2. The ISS video with its policies and security rules, and the GOES pictures.
3. The buttons on the cards and the menu entry.
4. The scheduled check of the addresses.

Asking Sen for permission can happen at any time.

**Done when:** on a real iPhone and Android phone, someone can open the ISS card, watch the video, switch streams and see the latest GOES picture, and nothing has reached YouTube before they press play.

---

## 11. Risks and Mitigations

| Risk | Impact | Mitigation |
|---|---|---|
| AvioADSB refuses permission, changes its terms or closes | No live planes | Ask first; ask FlyItalyADSB as a backup; provider interface; clear status UI; the rest of the sky works without planes |
| A visitor uses up the 100 requests a day | Planes missing until the quota resets | Slower polling after 10 minutes, pause when hidden, a message that says when planes return |
| CelesTrak changes its policy or format, or refuses a visitor | Ageing satellite data | Keep downloads for 2 hours, 15-minute error back-off, validation, last download and published fallback |
| Pages, DNS and live CORS are first tried at launch | Late surprises | Keep the build Pages-ready; test a production build locally; allow time in M6 |
| Mobile GPU/battery limits | Jank, overheating | Instancing, culling, LOD, performance mode, frame-rate cap, lazy textures |
| Sensor/orientation quirks across devices (iOS permission, compass drift) | Inaccurate pointing | Tackle in M2; calibration hint, manual offset, fallback to drag controls |
| Accuracy complaints (positions slightly off) | Loss of trust | Reference tests, show data freshness, note approximations |
| Licensing of textures, models and catalogues | Takedown or non-compliance | Track every asset in ATTRIBUTION.md; prefer public-domain or permissive licences |
| Scope creep | Never ships | Milestone gates; later ideas stay in section 4.3 |
| Privacy perception (location use) | Distrust | Exact location stays on the device, only a Grid Square is sent, plain-language privacy note |
| NASA or NOAA moves or stops a camera | An empty window | Addresses in one file, a scheduled check, a clear message, "Open on YouTube" |
| YouTube changes its rules or its player | No video, or more tracking than the policies say | Nothing loads before play is pressed; a link can replace the player; read the policies again when it changes |

---

## 12. Legal, Attribution and Disclaimers

- Flight data is community-sourced and may be incomplete or delayed. **Not for navigation, flight planning or safety-critical use.** Show this disclaimer in the About page.
- Credit data and asset sources (AvioADSB, adsbdb, CelesTrak, astronomy-engine, star and constellation datasets, NASA and any texture providers) on an Attribution page, and comply with each licence and terms of use (including non-commercial restrictions, and AvioADSB's credit, link and CC BY-NC 4.0 licence).
- Do not use any trademarked names or imagery in a misleading way.
- Credit NASA and CIRA/NOAA beside their cameras. Do not use their logos or suggest that they endorse Gazer. GOES pictures are not for forecasting or safety-critical use.
- If the project is ever monetised, re-check every data source's licence first.

---

## 13. Open Questions

These depend on other people or on the M1 spikes:

1. Does AvioADSB agree to Gazer using its API on a public, non-commercial site, with each visitor using their own quota?
2. If not, may a FlyItalyADSB key sit in a public page?
3. When will adsbdb's routes be free to use on a public site (see 5.5)?
4. ~~What are NOAA's terms for reusing GOES pictures?~~ Answered on 2026-12-29: anyone may use them with credit (see 5.7).
5. Will Sen allow its video in Gazer (see 5.7)?
6. YouTube asks sites to find out if each video is "made for kids", and to tell Google if any part of the site is for children. Does Kid mode, which has no video, count (see [ADR-0010](../architectural-decision-record/0010-onboard-cameras-through-youtube.md))?

---

## 14. Success Metrics

- First interactive frame under 3 seconds on 4G.
- A new user identifies their first object (plane, satellite or planet) within 60 seconds.
- Sun, moon and planet positions agree with a reference planetarium within a degree.
- ISS Visible Pass times match a trusted source to within a minute.
- 60 FPS on a recent phone in Sky View under the target load.
- Zero unhandled errors in a 30-minute soak test.
- The kids ask to use it again.

---

## Appendix A: Example User Stories

- As a plane spotter, I tap a plane in the sky and see its airline, type and where it is going.
- As a stargazer, I open the app and instantly see which bright dot is Jupiter.
- As a parent, I point my phone at the sky and my child sees constellation lines and names appear.
- As an enthusiast, I scrub time forward to see where the moon and planets will be tonight.
- As a user, I tap "ISS" and see when it next passes over me, and add it to my calendar.
- As a user, when the plane feed goes down, I see a clear message and the rest of the sky keeps working.

## Appendix B: Suggested Initial Backlog (M1)

1. Vite + React + TS strict scaffold with pnpm, linting, Prettier and Vitest.
2. CI workflow, under 5 minutes.
3. Ask AvioADSB and FlyItalyADSB for permission.
4. R3F canvas with placeholder sky dome and look-around controls.
5. Aircraft from AvioADSB in the browser, behind a provider interface.
6. Orbital data from CelesTrak in the browser, with validation and a 2-hour store; ISS propagation in a worker.
7. Attribution doc skeleton and privacy note draft.
