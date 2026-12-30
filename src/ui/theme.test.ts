import { beforeEach, describe, expect, test, vi } from 'vitest'
import page from '../../index.html?raw'
import css from '../index.css?raw'
import {
  APPEARANCE_KEY,
  DEFAULT_APPEARANCE,
  MODES,
  recallAppearance,
  THEMES,
  useAppearanceStore,
  type Appearance,
} from '../store/appearance-store.ts'
import { ON_SKY, READABLE } from './readable.ts'

type Colour = readonly [red: number, green: number, blue: number]

const channel = (hex: string, start: number) => parseInt(hex.slice(start, start + 2), 16) / 255
const readColours = (block: string) =>
  new Map(
    [...block.matchAll(/--color-([\w-]+): #(\w{6})/g)].map(([, name = '', hex = '']) => [
      name,
      [channel(hex, 0), channel(hex, 2), channel(hex, 4)] as const,
    ]),
  )
/** The colours that a selector sets, over those that the page has at first. */
const START = readColours(/@theme \{([^}]*)\}/.exec(css)?.[1] ?? '')
function coloursOf(...selectors: string[]) {
  const blocks = selectors.map((selector) => {
    const [, block] = css.split(`\n${selector} {`)
    if (!block) throw new Error(`index.css has no ${selector}`)
    return readColours(block.slice(0, block.indexOf('}')))
  })
  return new Map([...START, ...blocks.flatMap((block) => [...block])])
}

/** How bright it looks, as WCAG measures it. */
const light = (colour: Colour) => {
  const [r = 0, g = 0, b = 0] = colour.map((part) =>
    part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4,
  )
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
const contrast = (a: Colour, b: Colour) => {
  const [low = 0, high = 0] = [light(a), light(b)].toSorted((x, y) => x - y)
  return (high + 0.05) / (low + 0.05)
}
const over = (front: Colour, back: Colour, opacity: number): Colour => [
  front[0] * opacity + back[0] * (1 - opacity),
  front[1] * opacity + back[1] * (1 - opacity),
  front[2] * opacity + back[2] * (1 - opacity),
]
const opacityIn = (classes: string, colour: string) =>
  Number(new RegExp(`\\bbg-${colour}/(\\d+)\\b`).exec(classes)?.[1]) / 100

/** What the red theme leaves of a white sky. */
const TINT = /background: #(\w\w)0000;\s*mix-blend-mode: multiply/.exec(css)?.[1] ?? ''
const RED_SKY: Colour = [parseInt(TINT, 16) / 255, 0, 0]
const RED = coloursOf(":root[data-theme='red']")
/** The sky behind the controls can be as dark or as bright as this. */
const SKIES: readonly Colour[] = [
  [0, 0, 0],
  [1, 1, 1],
]
const LOOKS = [
  ...THEMES.flatMap((theme) => [
    { name: `${theme}, dark`, colours: coloursOf(`[data-theme='${theme}']`), skies: SKIES },
    {
      name: `${theme}, light`,
      colours: coloursOf(`[data-theme='${theme}']`, `[data-theme='${theme}'][data-mode='light']`),
      skies: SKIES,
    },
  ]),
  { name: 'red', colours: RED, skies: [[0, 0, 0], RED_SKY] as readonly Colour[] },
]

describe.each(LOOKS)('$name', ({ colours, skies }) => {
  const colour = (name: string): Colour => {
    const found = colours.get(name)
    if (!found) throw new Error(`There is no colour called ${name}`)
    return found
  }

  test.each(['ink', 'muted', 'problem', 'accent'])(
    '%s text meets WCAG AA wherever it can be',
    (name) => {
      const said = colour(name)
      const surface = colour('surface')
      const backs = [
        surface,
        // The top and bottom of a dialog.
        colour('raised'),
        // A field, and something that is pointed at.
        over(colour('ink'), surface, 0.05),
        over(colour('ink'), surface, 0.1),
        // A panel lets a little of the sky through.
        ...skies.map((sky) => over(surface, sky, 0.95)),
      ]
      for (const back of backs) expect(contrast(said, back)).toBeGreaterThan(4.5)
    },
  )

  test('text on a main button meets WCAG AA', () => {
    expect(contrast(colour('on-accent'), colour('accent'))).toBeGreaterThan(4.5)
  })

  test('what is chosen stands out from what is beside it', () => {
    expect(contrast(colour('accent'), colour('surface'))).toBeGreaterThan(3)
  })

  test('the controls and the names over the sky meet WCAG AA', () => {
    for (const sky of skies) {
      const control = over(colour('surface'), sky, opacityIn(READABLE, 'surface'))
      expect(contrast(colour('ink'), control)).toBeGreaterThan(4.5)
      const name = over(colour('night'), sky, opacityIn(ON_SKY, 'night'))
      expect(contrast(colour('white'), name)).toBeGreaterThan(4.5)
      expect(contrast(colour('constellation'), colour('night'))).toBeGreaterThan(4.5)
    }
  })
})

test('the strongest theme meets the highest level, WCAG AAA', () => {
  for (const { colours } of LOOKS.filter(({ name }) => name.startsWith('eclipse'))) {
    const back = colours.get('surface') ?? [0, 0, 0]
    for (const name of ['ink', 'muted', 'accent']) {
      expect(contrast(colours.get(name) ?? back, back)).toBeGreaterThan(7)
    }
  }
})

test('the date, which the red theme shows in pure red, meets WCAG AA', () => {
  expect(contrast([1, 0, 0], [0, 0, 0])).toBeGreaterThan(4.5)
})

test('before anything is chosen, the page looks like the first theme', () => {
  const [, body = ''] = /\nbody \{([^}]*)\}/.exec(css) ?? []
  expect(body).toContain('background: var(--color-surface)')
  expect(body).toContain('color: var(--color-ink)')
  expect(coloursOf("[data-theme='midnight']")).toEqual(START)
  const [r, g, b] = (START.get('surface') ?? []).map((part) => Math.round(part * 255))
  const hex = [r, g, b].map((part) => part?.toString(16).padStart(2, '0')).join('')
  expect(page).toContain(`<meta name="theme-color" content="#${hex}" />`)
})

test('the red theme has hardly any green or blue', () => {
  const others = [...RED].filter(([, [red, green, blue]]) => Math.max(green, blue) > 0.5 * red)
  expect(others).toEqual([])
})

describe('the choice of how it looks', () => {
  const { dataset } = document.documentElement
  beforeEach(() => {
    localStorage.clear()
    useAppearanceStore.getState().reset()
  })

  test('follows the device at first, and as it changes', () => {
    expect(recallAppearance()).toEqual(DEFAULT_APPEARANCE)
    expect(DEFAULT_APPEARANCE.mode).toBe('system')
    useAppearanceStore.setState({ isSystemLight: true })
    expect(dataset.mode).toBe('light')
    useAppearanceStore.setState({ isSystemLight: false })
    expect(dataset.mode).toBe('dark')
    useAppearanceStore.getState().change({ mode: 'light' })
    expect(dataset.mode).toBe('light')
  })

  test.each(['{', '7', 'null', '{"mode":"dim","theme":"beige","isRed":"yes"}'])(
    'is as at first if what was kept makes no sense: %s',
    (kept) => {
      localStorage.setItem(APPEARANCE_KEY, kept)
      expect(recallAppearance()).toEqual(DEFAULT_APPEARANCE)
    },
  )

  test('the page applies it before anything is drawn, just as the site does later', () => {
    const script = /<script>([\s\S]*?)<\/script>/.exec(page)?.[1] ?? ''
    expect(page.indexOf('<script>')).toBeLessThan(page.indexOf('<body>'))
    // oxlint-disable-next-line typescript/no-implied-eval, typescript/no-unsafe-type-assertion -- it is our own
    const run = new Function(script) as () => void
    for (const isSystemLight of [false, true]) {
      vi.stubGlobal('matchMedia', () => ({ matches: isSystemLight }))
      useAppearanceStore.setState({ isSystemLight })
      const choices: Appearance[] = MODES.flatMap((mode) =>
        [false, true].map((isRed) => ({ mode, theme: 'nebula' as const, isRed })),
      )
      for (const choice of choices) {
        useAppearanceStore.getState().change(choice)
        const expected = { mode: dataset.mode, theme: dataset.theme }
        dataset.mode = ''
        dataset.theme = ''
        run()
        expect(dataset).toMatchObject(expected)
      }
    }
    vi.unstubAllGlobals()
  })
})
