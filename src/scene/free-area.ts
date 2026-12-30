export interface Rect {
  x: number
  y: number
  width: number
  height: number
}

interface Size {
  width: number
  height: number
}

/**
 * The largest part of the view that a window over it leaves clear, on one of its four sides. If the
 * window leaves too little anywhere, it is the whole view, as if the window were not there.
 */
export function freeArea({ width, height }: Size, cover: Rect | null): Rect {
  const whole = { x: 0, y: 0, width, height }
  if (!cover) return whole
  const left = Math.max(0, cover.x)
  const top = Math.max(0, cover.y)
  const right = Math.min(width, cover.x + cover.width)
  const bottom = Math.min(height, cover.y + cover.height)
  if (right <= left || bottom <= top) return whole
  const sides: Rect[] = [
    { x: 0, y: 0, width: left, height },
    { x: right, y: 0, width: width - right, height },
    { x: 0, y: 0, width, height: top },
    { x: 0, y: bottom, width, height: height - bottom },
  ]
  const [best = whole] = sides.toSorted((a, b) => room(b) - room(a))
  return room(best) < room(whole) * LEAST_PART ? whole : best
}

/** What is put there must fit both ways, so a long thin strip is of little use. */
const room = ({ width, height }: Size) => Math.min(width, height)
const LEAST_PART = 0.3

/** What is left of an area between the controls along the top of the view and those along its bottom. */
export function between(area: Rect, top: number, bottom: number): Rect {
  const y = Math.max(area.y, top)
  const height = Math.min(area.y + area.height, bottom) - y
  // With very large text, there is nothing left between them.
  return height < area.height * LEAST_PART ? area : { ...area, y, height }
}

/** For the controls over a view, to say which of its edges they are along. */
export const CONTROLS = 'data-controls'

const find = (what: string) => document.querySelector(what)?.getBoundingClientRect()

/** The part of a view that the open card and the controls leave clear, from the view's top left. */
export function findFreeArea(view: Element, size: Size): Rect {
  const { x, y } = view.getBoundingClientRect()
  let free: Rect = { x: 0, y: 0, ...size }
  for (const window of document.querySelectorAll('[data-card], [data-quiz]')) {
    const cover = window.getBoundingClientRect()
    const left = freeArea(free, {
      x: cover.x - x - free.x,
      y: cover.y - y - free.y,
      width: cover.width,
      height: cover.height,
    })
    free = { ...left, x: left.x + free.x, y: left.y + free.y }
  }
  const top = find(`[${CONTROLS}='top']`)
  const bottom = find(`[${CONTROLS}='bottom']`)
  return between(free, top ? top.bottom - y : 0, bottom ? bottom.top - y : size.height)
}
