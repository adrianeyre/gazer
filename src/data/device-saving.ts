/** Whether someone has asked the browser to download less. Not every browser says. */
export function isSavingData(): boolean {
  // TypeScript does not know of it.
  const { connection } = navigator as Navigator & { connection?: { saveData?: boolean } }
  return connection?.saveData === true
}
