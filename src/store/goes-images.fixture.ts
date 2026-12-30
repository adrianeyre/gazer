import { act } from '@testing-library/react'
import { vi } from 'vitest'

/**
 * jsdom loads no pictures. This stands in for `Image`, and keeps the address of each one asked for
 * until the test says how it went.
 */
export function stubImages() {
  const asked: string[] = []
  const waiting: HTMLImageElement[] = []
  // Anything that is called with `new` may give back something else.
  vi.stubGlobal('Image', function Image() {
    const image = document.createElement('img')
    let address = ''
    Object.defineProperty(image, 'src', {
      get: () => address,
      set: (url: string) => {
        address = url
        if (url === '') return
        asked.push(url)
        waiting.push(image)
      },
    })
    return image
  })
  /** Answers the last picture that was asked for, and lets the site go on. */
  const answer = (how: 'load' | 'error') =>
    act(async () => {
      waiting.pop()?.dispatchEvent(new Event(how))
      await Promise.resolve()
    })
  return {
    asked,
    load: () => answer('load'),
    /** Refuses whatever is asked for, until nothing more is. */
    refuseAll: async () => {
      // oxlint-disable-next-line no-await-in-loop -- each is asked for only after the one before
      while (waiting.length > 0) await answer('error')
    },
    refuse: () => answer('error'),
  }
}
