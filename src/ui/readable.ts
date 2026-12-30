/** Text on a backing solid enough to read over any colour of sky, for the controls. */
export const READABLE = 'bg-surface/90 text-ink backdrop-blur-md'

/** What every window over the view is made of. Nothing blurs here: it would trap windows inside it. */
export const WINDOW = 'border border-ink/15 bg-surface text-ink shadow-window'

/** The same for labels in the sky itself, which is dark in every mode. */
export const ON_SKY = 'bg-night/85 text-white'

/** For small text straight on the sky, where a backing would hide too much of it. */
export const OUTLINED =
  '[text-shadow:0_0_2px_var(--color-night),0_0_2px_var(--color-night),0_0_4px_var(--color-night),0_0_6px_var(--color-night)]'
