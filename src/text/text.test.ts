import { expect, test } from 'vitest'

const FILES = import.meta.glob<string>(['../**/*.tsx', '!../**/*.test.tsx'], {
  query: '?raw',
  import: 'default',
  eager: true,
})

test.each(Object.entries(FILES))('%s has no words of its own', (_, code) => {
  const withoutNotes = code.replaceAll(/\/\*[\s\S]*?\*\//g, '').replaceAll(/^\s*\/\/.*$/gm, '')
  // Words between two tags, with nothing that only code would have.
  const between = withoutNotes.match(/(?<=[a-z"}/]>\s*)[A-Z][a-z’]+[^<>{}=;()]*(?=<\/|\{|<[a-z])/g)
  expect(between ?? []).toEqual([])
  // What a screen reader says, and what shows in an empty field.
  const attributes = withoutNotes.match(
    /(?:aria-label|title|placeholder|alt|label|name)="[A-Z][^"]*"/g,
  )
  expect(attributes ?? []).toEqual([])
})
