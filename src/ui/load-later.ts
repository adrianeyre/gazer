import { lazy, type ComponentType } from 'react'

const TRY_AGAIN_MS = 3000

/**
 * A part of the page that is not in the first download, because many visits never need it. Without a
 * connection it tries again until there is one, because an error would take the whole page away.
 */
export const loadLater = <Props extends object>(
  load: () => Promise<{ default: ComponentType<Props> }>,
) => lazy(() => keepTrying(load))

export async function keepTrying<Value>(load: () => Promise<Value>): Promise<Value> {
  for (;;) {
    try {
      // One at a time, which is the point.
      // oxlint-disable-next-line no-await-in-loop
      return await load()
    } catch {
      // oxlint-disable-next-line no-await-in-loop
      await new Promise((resolve) => setTimeout(resolve, TRY_AGAIN_MS))
    }
  }
}
