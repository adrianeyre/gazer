import type { ReactNode } from 'react'

interface Props {
  title: string
  children: ReactNode
}

/** A full-screen message for when the sky cannot be shown. The controls may be in front of its edges. */
export function MessageScreen({ title, children }: Props) {
  return (
    <main className="absolute inset-0 flex flex-col overflow-y-auto bg-surface px-6 py-40 text-center text-lg text-ink cramped:px-3">
      <div role="alert" className="m-auto flex max-w-md flex-col items-center gap-4">
        <h1 className="text-2xl font-bold">{title}</h1>
        {children}
      </div>
    </main>
  )
}
