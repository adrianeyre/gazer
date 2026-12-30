/** Keeps values on the device between visits. */
export interface Store {
  get: (key: string) => Promise<unknown>
  set: (key: string, value: unknown) => Promise<void>
}

const DATABASE = 'gazer'
const TABLE = 'sources'

/**
 * A store in IndexedDB, which workers can use and which has room for the full catalogue. Both
 * functions reject if the browser blocks storage, as some do in a private window.
 */
export function createBrowserStore(): Store {
  let database: Promise<IDBDatabase> | undefined

  async function open(): Promise<IDBDatabase> {
    const request = indexedDB.open(DATABASE, 1)
    request.addEventListener('upgradeneeded', () => request.result.createObjectStore(TABLE))
    const opened = await finish(request)
    opened.addEventListener('close', () => {
      database = undefined
    })
    // Another tab has a newer Gazer that needs to change the database.
    opened.addEventListener('versionchange', () => {
      opened.close()
      database = undefined
    })
    return opened
  }

  async function table(mode: IDBTransactionMode): Promise<IDBObjectStore> {
    database ??= open().catch((error: unknown) => {
      database = undefined // Try again next time.
      throw error
    })
    return (await database).transaction(TABLE, mode).objectStore(TABLE)
  }

  return {
    get: async (key) => finish((await table('readonly')).get(key)),
    set: async (key, value) => {
      await finish((await table('readwrite')).put(value, key))
    },
  }
}

function finish<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.addEventListener('success', () => resolve(request.result))
    request.addEventListener('error', () =>
      reject(request.error ?? new Error('The browser store failed')),
    )
  })
}
