import { expect, test, vi } from 'vitest'
import type { Candidate } from '../pick.ts'
import { chooseTapped, type Tapped } from './choose-tapped.ts'

const PLANE = { kind: 'aircraft', id: 'abc123', name: 'BAW123' } as const
const ISS = { kind: 'satellite', catalogueNumber: 25544 } as const
const at = (distance: number): Candidate => ({ object: PLANE, distance })

/** Everything at once: a City's name and dot, on a Country, with nothing in the air. */
const tapped = (changes: Partial<Tapped> = {}): Tapped => ({
  marks: [],
  labels: [],
  findName: () => null,
  findCity: () => 'city:2988507',
  findGround: () => 'FR',
  ...changes,
})

test('the dot of a City wins over the Country below it', () => {
  expect(chooseTapped(tapped())).toEqual({ landmark: 'city:2988507' })
})

test('so does its name', () => {
  const name = tapped({ findName: () => 'city:2996944', findCity: () => null })
  expect(chooseTapped(name)).toEqual({ landmark: 'city:2996944' })
})

test('a name wins over a dot that is only near', () => {
  expect(chooseTapped(tapped({ findName: () => 'FR' }))).toEqual({ landmark: 'FR' })
})

test('a plane or satellite on the tap wins over a City, by its mark or its label', () => {
  expect(chooseTapped(tapped({ marks: [at(8)] }))).toEqual({ object: PLANE })
  expect(chooseTapped(tapped({ labels: [{ object: ISS, distance: 8 }] }))).toEqual({ object: ISS })
})

test('one that is only near does not', () => {
  expect(chooseTapped(tapped({ marks: [at(20)] }))).toEqual({ landmark: 'city:2988507' })
})

test('where there is no City, it is the Country', () => {
  expect(chooseTapped(tapped({ findCity: () => null }))).toEqual({ landmark: 'FR' })
})

test('over the sea, it is whatever is near, or nothing', () => {
  const sea = { findCity: () => null, findGround: () => null }
  expect(chooseTapped(tapped({ ...sea, marks: [at(20)] }))).toEqual({ object: PLANE })
  expect(chooseTapped(tapped(sea))).toBeNull()
})

test('the keyboard reaches further for a plane', () => {
  expect(chooseTapped(tapped({ marks: [at(20)] }), 60)).toEqual({ object: PLANE })
})

test('does not look at the ground if something above it was tapped', () => {
  const findGround = vi.fn<() => string>(() => 'FR')
  chooseTapped(tapped({ marks: [at(2)], findGround }))
  expect(findGround).not.toHaveBeenCalled()
})
