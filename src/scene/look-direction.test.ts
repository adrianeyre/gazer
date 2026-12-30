import { describe, expect, test } from 'vitest'
import { turn } from './look-direction.ts'

const north = { azimuth: 0, elevation: 0 }

describe('turning the view', () => {
  test('adds the change to each angle', () => {
    expect(turn({ azimuth: 90, elevation: 10 }, 15, -30)).toEqual({ azimuth: 105, elevation: -20 })
  })

  test('stops at straight up', () => {
    expect(turn(north, 0, 90).elevation).toBe(90)
    expect(turn(north, 0, 90.1).elevation).toBe(90)
    expect(turn(north, 0, 5000).elevation).toBe(90)
  })

  test('stops at straight down', () => {
    expect(turn(north, 0, -90).elevation).toBe(-90)
    expect(turn(north, 0, -90.1).elevation).toBe(-90)
    expect(turn(north, 0, -5000).elevation).toBe(-90)
  })

  test('comes straight back from a limit', () => {
    const straightUp = turn(north, 0, 5000)
    expect(turn(straightUp, 0, -10).elevation).toBe(80)
  })

  test('goes all the way round through north', () => {
    expect(turn({ azimuth: 350, elevation: 0 }, 20, 0).azimuth).toBe(10)
    expect(turn({ azimuth: 10, elevation: 0 }, -20, 0).azimuth).toBe(350)
    expect(turn(north, -730, 0).azimuth).toBe(350)
    expect(turn(north, -1e-20, 0).azimuth).toBe(0)
  })
})
