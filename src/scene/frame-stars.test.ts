import { PerspectiveCamera } from 'three'
import { describe, expect, test } from 'vitest'
import { constellationStars, frameConstellation } from './frame-stars.ts'
import { pointCamera, starsToScene } from './scene-space.ts'

const GREENWICH = { latitude: 51.4779, longitude: 0, heightKm: 0 }
const NIGHT = new Date('2026-12-29T22:00:00Z')
const SIZE = { width: 1440, height: 860 }
const WHOLE = { x: 0, y: 0, ...SIZE }

/** Where every star of a constellation is on the screen, in pixels. */
function starsOnScreen(id: string, free: typeof WHOLE) {
  const framing = frameConstellation(id, GREENWICH, NIGHT, SIZE, free)
  if (!framing) throw new Error(`No ${id}`)
  const camera = new PerspectiveCamera(60, SIZE.width / SIZE.height, 0.1, 1000)
  pointCamera(camera, framing, framing.fieldOfView)
  camera.updateMatrixWorld()
  const turn = starsToScene(GREENWICH, NIGHT)
  return constellationStars(id).map((star) => {
    const { x, y } = star.applyMatrix4(turn).project(camera)
    return { x: ((x + 1) / 2) * SIZE.width, y: ((1 - y) / 2) * SIZE.height }
  })
}

describe.each(['Ori', 'UMa', 'Cas', 'Gem'])('%s', (id) => {
  test.each([WHOLE, { x: 0, y: 0, width: 1000, height: 860 }])(
    'fills the free part of the screen, and all of it is in there',
    (free) => {
      const stars = starsOnScreen(id, free)
      const across = stars.map(({ x }) => x)
      const down = stars.map(({ y }) => y)
      expect(Math.min(...across)).toBeGreaterThan(free.x)
      expect(Math.max(...across)).toBeLessThan(free.x + free.width)
      expect(Math.min(...down)).toBeGreaterThan(free.y)
      expect(Math.max(...down)).toBeLessThan(free.y + free.height)
      const filled = Math.max(
        (Math.max(...across) - Math.min(...across)) / free.width,
        (Math.max(...down) - Math.min(...down)) / free.height,
      )
      expect(filled).toBeGreaterThan(0.7)
    },
  )
})

test('gives nothing for a constellation that is not there', () => {
  expect(frameConstellation('Xyz', GREENWICH, NIGHT, SIZE, WHOLE)).toBeNull()
})
