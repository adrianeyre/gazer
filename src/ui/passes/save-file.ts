/** Long enough for a slow phone to have read the file. */
const KEEP_FOR_MS = 60_000

/** Gives someone a file to save, or to open in another app. */
export function saveFile(name: string, type: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type }))
  const link = document.createElement('a')
  link.href = url
  link.download = name
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), KEEP_FOR_MS)
}
