# How it works

Gazer is a static site. Everything happens in the browser, and GitHub Pages only holds the files.

| Part | Made with |
|---|---|
| Interface | React 19, Tailwind CSS 4 |
| 3D | three.js through React Three Fiber, with shaders of its own for stars, planets and air |
| State | Zustand |
| Sun, Moon and planets | astronomy-engine |
| Satellites | satellite.js, in a Web Worker |
| Offline use | Workbox, through vite-plugin-pwa |
| Build and tests | Vite 8, TypeScript 7, Vitest, Playwright, oxlint and Prettier |

## Where things are

| Folder | What it holds |
|---|---|
| `src/app` | The page, and what is on it |
| `src/scene` | The 3D views: the sky, and `globe`, `solar` and `detail` |
| `src/astro` | Where things are in the sky |
| `src/data` | Live sources, star lists, maps, close-up pictures and models |
| `src/store` | What the views and the interface share |
| `src/ui` | Controls, cards and dialogs |
| `src/text` | Every word on the screen, the facts, what there is to learn, and the policies |
| `src/workers` | The satellite calculations |
| `scripts` | What makes the data, pictures, icons and security policy, and what checks the cameras |
| `spikes` | Development pages that try out data, sensors and speed |
| `e2e` | Browser tests of the builds |
| `public` | Icons, the picture for shared links, and what search engines read |

## How a close look loads

`src/scene/detail` shows one object. It loads a small picture first, and a sharper one once the camera has arrived. `detail-files.ts` chooses how sharp, from the graphics card, the memory, and whether someone is saving data. Everything is released when the view closes.

`aircraft-models.ts` chooses a model by an aircraft's type code. `scripts/convert-aircraft.sh` makes the models, which are under the GPL ([ADR-0008](architectural-decision-record/0008-aircraft-models-under-the-gpl.md)). `AircraftDetail.tsx` draws the sky and the clouds around it.

`satellite-models.ts` chooses a model by a satellite's name. NASA's models are files, and `build-satellite.ts` draws the rest. To add one, put the file through `scripts/convert-object-detail.sh`, add it to `load-model.ts` and `satellite-models.ts`, and credit it in [ATTRIBUTION.md](ATTRIBUTION.md).

## How the views join up

`src/scene/zoom-view.ts` does all zooming. At the end of one view it goes on to the next, starting from the same side and size, so that nothing jumps. One scroll leaves at most one view. `src/app/useShownView.ts` fades between them. `free-area.ts` finds what the cards and controls leave clear, and `frame-stars.ts` fits a constellation in it.

## How Landmarks work

`src/data/landmarks` holds what each Country, Territory and continent is, with its shape, its facts and its flag. The shapes load when the globe first opens, the facts and a flag with a card, and a continent's stories with the first card there. All of them are kept for later.

`src/store/landmark-store.ts` says which Landmark is picked out. It is not a Sky Object, so picking one lets go of the other. In `src/scene/globe`, `land-names.ts` chooses which names show, `land-pick.ts` finds what is under a tap, `land-mask.ts` lights a land up, and `frame-landmark.ts` turns the globe until it fits beside its card. `LandmarkCard.tsx` is the card, in the same `CardFrame.tsx` as every other.

Cities come from the same list as choosing a place by hand, `src/data/cities/cities.txt`. `city-store.ts` loads it once, when the globe is near enough to show them, or when the search, the list of Landmarks or a shared link needs it. A City is the Landmark `city:` and its GeoNames number. `globe-cities.ts` chooses which show in each frame, `choose-tapped.ts` says what wins a tap, and `CityCard.tsx` is their card. `src/ui/landmarks` also has the list.

## Onboard Cameras

`src/data/cameras/addresses.ts` has every address, and the security policy and the daily check read the same file. `camera-store.ts` holds which camera is open and whether its video plays. Anything that has to stop a video goes through its `stop`: a clock that moves, a dialog, Kid mode or a lost connection. `IssVideo.tsx` is the only place that may load YouTube's player, and only once someone has pressed play ([ADR-0010](architectural-decision-record/0010-onboard-cameras-through-youtube.md)).

`goes-store.ts` gets the pictures from GOES. It asks for the last scan that NOAA should have published, by the time in its name, and goes back through the last hour if that is missing.

### When a camera stops working

[`cameras.yml`](../.github/workflows/cameras.yml) checks every camera once a day. After two failures in a row it opens an issue that names the camera, and adds to that issue each day until it works. Close it yourself when it does. GitHub can run it only once the repository is public, and [stops it](https://docs.github.com/actions/managing-workflow-runs/disabling-and-enabling-a-workflow) after 60 days without a commit.

1. Run `pnpm check-cameras`, which does the same from your computer. If everything works, wait a day.
2. **A stream that ended, is missing or may not be embedded:** look on [NASA's channel](https://www.youtube.com/@NASA/streams) for the one that took its place, and put its address in `STREAMS`. Check that it shows what its name says. If there is none, take that stream out, along with its name in `src/text/en.ts`.
3. **A picture that is old or missing:** look at [NOAA STAR](https://www.star.nesdis.noaa.gov/goes/index.php), which says when a satellite is being looked after. If another satellite has taken over, change its folder in `addresses.ts`, its catalogue number in `cameras.ts` and its words. If only the names of the files have changed, mend `goesUrl`.
4. **"This check cannot tell":** YouTube has changed its page, or will not answer GitHub. If the video plays on the site, mend `scripts/camera-check.ts`.
5. Change the date in `addresses.ts`, `docs/ATTRIBUTION.md` and PRD 5.7, and run `pnpm check-cameras` again.

## Read more

The [product requirements](product-requirements-document/gazer-prd.md) have the details, from section 6. The [decision records](architectural-decision-record/) say why it is this way.
