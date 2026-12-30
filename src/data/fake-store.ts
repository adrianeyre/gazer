import type { Store } from './store.ts'

/** Stands in for the browser's store in tests. Copies values, as the real one does. */
export function createFakeStore(): Store {
  const entries = new Map<string, unknown>()
  return {
    get: async (key) => structuredClone(entries.get(key)),
    set: async (key, value) => {
      entries.set(key, structuredClone(value))
    },
  }
}
