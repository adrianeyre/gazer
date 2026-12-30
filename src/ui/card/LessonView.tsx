import { text } from '../../text/text.ts'
import type { Lesson } from './learn.ts'

type Props = Pick<Lesson, 'paragraphs' | 'sources'> & Partial<Pick<Lesson, 'numbers' | 'parts'>>

/** The "Learn more" part of a card. */
export function LessonView({ paragraphs, numbers = [], parts = [], sources }: Props) {
  return (
    <section aria-label={text.learn.title} className="mt-4 border-t border-ink/15 pt-3">
      <h3 className="text-base font-bold">{text.learn.title}</h3>
      <div className="mt-2 flex flex-col gap-2 leading-relaxed">
        {paragraphs.map((words) => (
          <p key={words}>{words}</p>
        ))}
      </div>
      {numbers.length > 0 && (
        <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 rounded-xl bg-ink/5 p-3 tabular-nums">
          {numbers.map(({ label, value }) => (
            <div key={label} className="contents">
              <dt className="text-muted">{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
      )}
      {parts.map(({ title, words }) => (
        <section key={words} className="mt-3 leading-relaxed">
          <h4 className="font-semibold text-accent">{title}</h4>
          <p>{words}</p>
        </section>
      ))}
      {sources.length > 0 && (
        <p className="mt-3 text-xs text-muted">
          {text.learn.sources}{' '}
          {sources.map(({ name, url }, index) => (
            <span key={url}>
              {index > 0 && ', '}
              <a href={url} target="_blank" rel="noreferrer" className="text-ink underline">
                {name}
              </a>
            </span>
          ))}
        </p>
      )}
    </section>
  )
}
