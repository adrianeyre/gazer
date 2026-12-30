import { useMemo } from 'react'
import CHANGELOG from '../../../CHANGELOG.md?raw'
import { text } from '../../text/text.ts'
import { OutsideLink } from '../about/OutsideLink.tsx'
import { Dialog } from '../Dialog.tsx'
import { readChangelog, type Block, type Piece } from './read-changelog.ts'

/** What each version changed, from `CHANGELOG.md`. */
export function ChangelogDialog({ onClose }: { onClose: () => void }) {
  const blocks = useMemo(() => readChangelog(CHANGELOG), [])
  return (
    <Dialog name="changelog" title={text.footer.changelog} width="wide" onClose={onClose}>
      <div className="flex max-w-prose flex-col gap-3">
        {blocks.map((block, index) => (
          // The file never changes while it is on the screen.
          // oxlint-disable-next-line react/no-array-index-key
          <BlockOf key={index} block={block} />
        ))}
      </div>
    </Dialog>
  )
}

function BlockOf({ block }: { block: Block }) {
  if (block.kind === 'list') {
    return (
      <ul className="flex list-disc flex-col gap-1.5 pl-5 marker:text-accent">
        {block.items.map((pieces, index) => (
          // oxlint-disable-next-line react/no-array-index-key
          <li key={index}>
            <Pieces of={pieces} />
          </li>
        ))}
      </ul>
    )
  }
  const pieces = <Pieces of={block.pieces} />
  if (block.kind === 'version') {
    return (
      <h3 className="border-t border-ink/15 pt-4 text-lg font-semibold first:border-0 first:pt-0">
        {pieces}
      </h3>
    )
  }
  if (block.kind === 'heading') return <h4 className="font-semibold text-accent">{pieces}</h4>
  return <p>{pieces}</p>
}

const Pieces = ({ of: pieces }: { of: readonly Piece[] }) =>
  pieces.map(({ text: said, look, url }, index) => {
    // The same words can come twice, and the pieces never change places.
    /* oxlint-disable react/no-array-index-key */
    if (url) {
      return (
        <OutsideLink key={index} href={url}>
          {said}
        </OutsideLink>
      )
    }
    if (look === 'strong') return <strong key={index}>{said}</strong>
    if (look === 'code') {
      return (
        <code key={index} className="rounded bg-ink/10 px-1">
          {said}
        </code>
      )
    }
    /* oxlint-enable react/no-array-index-key */
    return said
  })
