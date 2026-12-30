/** Some browsers block storage, as in a private window. What it holds then lasts until a reload. */
export function withStorage<T>(action: (storage: Storage) => T): T | null {
  try {
    return action(localStorage)
  } catch {
    return null
  }
}
