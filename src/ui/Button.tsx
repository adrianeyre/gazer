import type { ComponentProps } from 'react'

const LOOKS = {
  main: 'bg-accent text-on-accent hover:brightness-110',
  other: 'border border-ink/25 text-ink hover:bg-ink/10',
}

interface Props extends ComponentProps<'button'> {
  look?: keyof typeof LOOKS
}

export function Button({ look = 'main', ...props }: Props) {
  return (
    <button
      type="button"
      className={`flex min-h-10 cursor-pointer items-center justify-center gap-2 self-start rounded-xl px-4 py-2 font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink disabled:cursor-not-allowed disabled:opacity-50 pointer-coarse:min-h-11 kid:py-4 kid:text-lg ${LOOKS[look]}`}
      {...props}
    />
  )
}
