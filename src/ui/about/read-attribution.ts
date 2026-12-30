/** A piece of a table cell: plain words, or a link to another site. */
export interface Part {
  text: string
  url?: string
}

/** One asset or data source. */
export interface Attribution {
  name: Part[]
  source: Part[]
  author: Part[]
  licence: Part[]
  credit: Part[]
  /** What Gazer changed, which some licences ask to be told, or null if nothing. */
  changed: Part[] | null
}

export interface AttributionSection {
  title: string
  entries: Attribution[]
}

/**
 * Reads `docs/ATTRIBUTION.md`, so that the site and the file can never say different things. It throws
 * if a row does not have the usual columns, because leaving one out could break a licence.
 */
export function readAttribution(markdown: string): AttributionSection[] {
  return markdown
    .split(/^## /m)
    .slice(1)
    .map((section) => {
      const [title = '', ...lines] = section.split('\n')
      const [, , ...rows] = lines.filter((line) => line.startsWith('|'))
      return { title: title.trim(), entries: rows.map(readRow) }
    })
}

function readRow(row: string): Attribution {
  const cells = row
    .slice(1, row.lastIndexOf('|'))
    .split('|')
    .map((cell) => cell.trim())
  const [name, source, author, licence, credit, use] = cells
  if (cells.length !== 6 || !name || !source || !author || !licence || !credit || !use) {
    throw new Error(`docs/ATTRIBUTION.md has a row without six full columns: ${row.slice(0, 60)}`)
  }
  const changed = /\bChanged: (.+)$/.exec(use)?.[1]
  return {
    name: readParts(name),
    source: readParts(source),
    author: readParts(author),
    licence: readParts(licence),
    credit: readParts(credit),
    changed: changed === undefined ? null : readParts(changed),
  }
}

/** Splits up the links. The names of files, and links to them, are for whoever reads the code. */
function readParts(markdown: string): Part[] {
  const parts: Part[] = []
  let end = 0
  for (const match of markdown.matchAll(/\[([^\]]+)\]\(([^)]+)\)/g)) {
    const [whole, words = '', url = ''] = match
    parts.push({ text: plain(markdown.slice(end, match.index)) })
    parts.push({ text: plain(words), ...(url.startsWith('https://') && { url }) })
    end = match.index + whole.length
  }
  parts.push({ text: plain(markdown.slice(end)) })
  return parts.filter((part) => part.text !== '')
}

/** Leaves out what marks code, and the numbers of issues. */
const plain = (markdown: string) => markdown.replaceAll('`', '').replaceAll(/ \(#\d+\)/g, '')
