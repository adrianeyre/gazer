import { useCallback, useEffect, useRef, useState } from 'react'

export type Loaded<T> = { status: 'loading' } | { status: 'failed' } | { status: 'ready'; value: T }

/** Loads something for as long as it is needed, and can try again. `load` must stay the same. */
export function useLoaded<T>(load: () => Promise<T>): [Loaded<T>, retry: () => void] {
  const [state, setState] = useState<Loaded<T>>({ status: 'loading' })
  /** Only what was asked for last may answer. */
  const latest = useRef<object>(null)

  const start = useCallback(() => {
    const asked = {}
    latest.current = asked
    const show = (next: Loaded<T>) => {
      if (latest.current === asked) setState(next)
    }
    load().then(
      (value) => show({ status: 'ready', value }),
      () => show({ status: 'failed' }),
    )
  }, [load])

  useEffect(() => {
    start()
    return () => {
      latest.current = null
    }
  }, [start])

  const retry = useCallback(() => {
    setState({ status: 'loading' })
    start()
  }, [start])
  return [state, retry]
}
