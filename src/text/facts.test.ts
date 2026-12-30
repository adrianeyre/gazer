import { expect, test } from 'vitest'
import { BODIES } from '../astro/solar-system.ts'
import { FACTS } from './facts.ts'

const OBJECTS = [...BODIES, 'ISS'] as const

test('there are facts about the Sun, the Moon, the seven other planets and the ISS', () => {
  expect(Object.keys(FACTS).toSorted()).toEqual(OBJECTS.toSorted())
})

test.each(OBJECTS)('%s has three facts, each in both versions and with a source', (name) => {
  expect(FACTS[name]).toHaveLength(3)
  for (const { standard, kid, source } of FACTS[name]) {
    for (const words of [standard, kid]) {
      const versions = typeof words === 'string' ? [words] : [words.metric, words.imperial]
      for (const version of versions) expect(version).toMatch(/^[A-Z].*[.!]$/)
    }
    expect(kid).not.toEqual(standard)
    expect(source).toMatch(/^https:\/\/(science|www)\.nasa\.gov\//)
  }
})

test('a measurement is in each choice of units', () => {
  const all = OBJECTS.flatMap((name) => FACTS[name].flatMap(({ standard, kid }) => [standard, kid]))
  const same = all.filter((words) => typeof words === 'string')
  expect(same.filter((words) => /°|\d (km|mph|metres|feet|miles)/.test(words))).toEqual([])
  const each = all.filter((words) => typeof words !== 'string')
  expect(each.filter(({ metric }) => !/°C|km\/h|metres/.test(metric))).toEqual([])
  expect(each.filter(({ imperial }) => !/°F|mph|feet/.test(imperial))).toEqual([])
})
