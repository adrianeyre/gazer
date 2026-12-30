/** A piece of a line: plain words, words that stand out, code, or a link. */
export interface Piece {
  text: string
  look?: 'strong' | 'code'
  url?: string
}

export type Block =
  | { kind: 'version' | 'heading' | 'paragraph'; pieces: Piece[] }
  | { kind: 'list'; items: Piece[][] }

/**
 * Reads as much Markdown as `CHANGELOG.md` has: headings, lists, links, bold words and code.
 * semantic-release writes most of that file. Anything else shows as it is, and never as HTML.
 */
export function readChangelog(markdown: string): Block[] {
  const blocks: Block[] = []
  let isAfterBlank = true
  for (const line of markdown.split(/\r?\n/)) {
    const [, marks = '', heading = ''] = /^(#{1,6}) +(.+)$/.exec(line) ?? []
    const item = /^\s*[*-] +(.+)$/.exec(line)?.[1]
    const last = blocks.at(-1)
    // The first heading is the title, which the dialog has already.
    if (marks === '#' && blocks.length === 0) continue
    if (marks) {
      blocks.push({ kind: marks.length <= 2 ? 'version' : 'heading', pieces: readPieces(heading) })
    } else if (item !== undefined) {
      if (last?.kind === 'list') last.items.push(readPieces(item))
      else blocks.push({ kind: 'list', items: [readPieces(item)] })
    } else if (line.trim() !== '') {
      if (last?.kind === 'paragraph' && !isAfterBlank) {
        last.pieces.push({ text: ' ' }, ...readPieces(line.trim()))
      } else blocks.push({ kind: 'paragraph', pieces: readPieces(line.trim()) })
    }
    isAfterBlank = line.trim() === ''
  }
  return blocks
}

const MARKED =
  /\*\*(?<strong>.+?)\*\*|`(?<code>[^`]+)`|\[(?<words>[^\]]+)\]\((?<url>https:\/\/[^)\s]+)\)/g

function readPieces(line: string): Piece[] {
  const pieces: Piece[] = []
  let end = 0
  for (const match of line.matchAll(MARKED)) {
    const { strong, code, words, url } = match.groups ?? {}
    pieces.push({ text: line.slice(end, match.index) })
    if (strong) pieces.push({ text: strong, look: 'strong' })
    else if (code) pieces.push({ text: code, look: 'code' })
    else if (words && url) pieces.push({ text: words, url })
    end = match.index + match[0].length
  }
  pieces.push({ text: line.slice(end) })
  return pieces.filter(({ text }) => text !== '')
}
