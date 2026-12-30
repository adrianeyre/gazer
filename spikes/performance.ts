import { answer, PLACE } from './recorded-sky.ts'

/**
 * Runs the real site on a recorded sky, and measures it. A phone can open this page and press the
 * buttons. `scripts/measure-performance.ts` calls the same functions on a computer.
 */
const realFetch = window.fetch.bind(window)
window.fetch = (input, init) => {
  const url = new URL(input instanceof Request ? input.url : input, location.href)
  if (url.origin === location.origin || url.protocol === 'blob:') return realFetch(input, init)
  return Promise.resolve(answer(url, Date.now()))
}

const problems: string[] = []
window.addEventListener('error', ({ message }) => problems.push(message))
window.addEventListener('unhandledrejection', ({ reason }) => problems.push(String(reason)))

localStorage.setItem('gazer:place', JSON.stringify(PLACE))
localStorage.setItem('gazer:full-catalogue', 'true')
// The suggestion would cover the sky, and has tests of its own.
localStorage.setItem('gazer:performance-suggested', 'yes')

// After the lines above, because the site reads what it remembers as it starts.
await import('../src/main.tsx')
const [
  { useAircraftStore },
  { useClockStore },
  { useGlobeStore },
  { useLookStore },
  { useSatelliteStore },
  { useSelectionStore },
  { useViewStore },
  { flyTo },
] = await Promise.all([
  import('../src/store/aircraft-store.ts'),
  import('../src/store/clock-store.ts'),
  import('../src/store/globe-store.ts'),
  import('../src/store/look-store.ts'),
  import('../src/store/satellite-store.ts'),
  import('../src/store/selection-store.ts'),
  import('../src/store/view-store.ts'),
  import('../src/scene/detail/DetailMover.tsx'),
])

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

const count = () => ({
  planes: useAircraftStore.getState().tracks.size,
  satellites: useSatelliteStore.getState().satellites.size,
})

async function whenReady() {
  while (count().planes === 0 || count().satellites < 10_000) await wait(100)
  // The first positions of every satellite.
  await wait(3000)
}

/** Turns the Sky View all the time, as a phone does, and times every frame. */
async function measureFrames(seconds: number) {
  useViewStore.getState().choose('sky')
  await whenReady()
  useLookStore.getState().pointAt({ azimuth: 0, elevation: 35 })
  return timeFrames(seconds, () => useLookStore.getState().turnBy(0.2, 0))
}

/** Heights to look at the globe from, in the Earth's radius: all of it, a continent, and Europe close up. */
const GLOBE_HEIGHTS = { far: 2.4, middle: 0.8, near: 0.25 }

/** Turns the globe all the time, over Europe and on round the Earth, and times every frame. */
async function measureGlobeFrames(seconds: number, from: keyof typeof GLOBE_HEIGHTS) {
  useViewStore.getState().choose('globe')
  await whenReady()
  const { lookAt } = useGlobeStore.getState()
  lookAt({ latitude: 48, longitude: -10, altitude: GLOBE_HEIGHTS[from] })
  // Whatever it downloads for that height.
  await wait(3000)
  // Whether anything is drawn over the map, or the result would mean little.
  const names = document.querySelectorAll('[data-landmark][style*="visible"]').length
  const step = 0.05 + GLOBE_HEIGHTS[from] / 10
  return {
    names,
    ...(await timeFrames(seconds, () => useGlobeStore.getState().turnBy(step, 0))),
  }
}

async function timeFrames(seconds: number, turn: () => void) {
  const gaps: number[] = []
  await new Promise<void>((resolve) => {
    let start = 0
    let last = 0
    const frame = (now: number) => {
      if (last) gaps.push(now - last)
      start ||= now
      last = now
      turn()
      if (now - start < seconds * 1000) requestAnimationFrame(frame)
      else resolve()
    }
    requestAnimationFrame(frame)
  })
  const sorted = gaps.toSorted((a, b) => a - b)
  const total = gaps.reduce((sum, gap) => sum + gap, 0)
  const at = (share: number) =>
    Math.round((sorted[Math.floor(sorted.length * share)] ?? 0) * 10) / 10
  return {
    ...count(),
    framesPerSecond: Math.round((gaps.length * 10_000) / total) / 10,
    usualGapMs: at(0.5),
    slowest1PercentMs: at(0.99),
    longestGapMs: at(1 - Number.EPSILON),
    framesOver25Ms: gaps.filter((gap) => gap > 25).length,
    frames: gaps.length,
  }
}

/** Opens each of the four views in turn. */
async function goRound(times: number, restMs = 700) {
  for (let time = 0; time < times; time += 1) {
    useViewStore.getState().choose('sky')
    await wait(restMs)
    useViewStore.getState().choose('globe')
    await wait(restMs)
    useViewStore.getState().choose('solar')
    await wait(restMs)
    // A different one each time, as someone would.
    flyTo({
      kind: 'body',
      name: (['Moon', 'Mars', 'Saturn', 'Jupiter'] as const)[time % 4] ?? 'Moon',
    })
    await wait(restMs)
  }
  useViewStore.getState().choose('sky')
  await wait(1500)
}

/** Uses the whole site for a long time: turns the sky, opens cards and views, and moves the clock. */
async function keepUsing(minutes: number) {
  const end = Date.now() + minutes * 60_000
  let round = 0
  while (Date.now() < end) {
    useViewStore.getState().choose('sky')
    for (let step = 0; step < 200; step += 1) {
      useLookStore.getState().turnBy(0.5, 0)
      await wait(50)
    }
    const [plane] = useAircraftStore.getState().tracks.keys()
    if (plane) useSelectionStore.getState().select({ kind: 'aircraft', id: plane, name: plane })
    await wait(5000)
    useClockStore.getState().run(round % 2 ? 3600 : -60)
    await wait(3000)
    useClockStore.getState().returnToLive()
    await goRound(1, 4000)
    useSelectionStore.getState().clear()
    round += 1
  }
  return { rounds: round, problems }
}

const measuring = { whenReady, measureFrames, measureGlobeFrames, goRound, keepUsing, problems }
Object.assign(window, { measuring })

// Style sheets would need a place in the site's own, so this sets everything here.
const panel = document.createElement('div')
Object.assign(panel.style, {
  position: 'fixed',
  bottom: '6rem',
  left: '1rem',
  right: '1rem',
  zIndex: '100',
  display: 'flex',
  flexWrap: 'wrap',
  gap: '0.5rem',
  font: '14px system-ui',
  pointerEvents: 'none',
})
const results = document.createElement('pre')
Object.assign(results.style, { width: '100%', whiteSpace: 'pre-wrap', userSelect: 'all' })
results.textContent = navigator.userAgent

function addButton(name: string, measure: () => Promise<unknown>) {
  const button = document.createElement('button')
  button.textContent = name
  Object.assign(button.style, {
    padding: '0.6rem 1rem',
    background: '#fff',
    color: '#000',
    borderRadius: '2rem',
    pointerEvents: 'auto',
  })
  button.addEventListener('click', () => {
    results.textContent = `${name}…`
    void measure().then((result) => {
      results.textContent = `${name}\n${JSON.stringify({ result, problems }, null, 1)}\n${navigator.userAgent}`
    })
  })
  panel.append(button)
}
if (!new URLSearchParams(location.search).has('quiet')) {
  addButton('Frames for 30 s', () => measureFrames(30))
  addButton('Globe for 30 s', () => measureGlobeFrames(30, 'middle'))
  addButton('Globe close up for 30 s', () => measureGlobeFrames(30, 'near'))
  addButton('All views 20 times', () => goRound(20))
  addButton('Use it for 30 minutes', () => keepUsing(30))
  panel.append(results)
  document.body.append(panel)
}
