import { expect, test } from 'vitest'
import { between, freeArea } from './free-area.ts'

const SIZE = { width: 1000, height: 600 }

test('is all of the view without a window over it', () => {
  expect(freeArea(SIZE, null)).toEqual({ x: 0, y: 0, ...SIZE })
  expect(freeArea(SIZE, { x: 1200, y: 0, width: 100, height: 100 })).toEqual({
    x: 0,
    y: 0,
    ...SIZE,
  })
})

test('is beside a card on the right, and above a sheet along the bottom', () => {
  expect(freeArea(SIZE, { x: 700, y: 100, width: 300, height: 500 })).toEqual({
    x: 0,
    y: 0,
    width: 700,
    height: 600,
  })
  const phone = { width: 390, height: 800 }
  expect(freeArea(phone, { x: 0, y: 450, width: 390, height: 350 })).toEqual({
    x: 0,
    y: 0,
    width: 390,
    height: 450,
  })
})

test('ignores a window that leaves too little anywhere', () => {
  expect(freeArea(SIZE, { x: 20, y: 20, width: 960, height: 560 })).toEqual({ x: 0, y: 0, ...SIZE })
})

test('leaves out the controls along the top and the bottom, if anything is left between them', () => {
  const whole = { x: 0, y: 0, ...SIZE }
  expect(between(whole, 64, 540)).toEqual({ ...whole, y: 64, height: 476 })
  expect(between(whole, 300, 400)).toEqual(whole)
})
