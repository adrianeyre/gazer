import { afterEach, expect, test } from 'vitest'
import { useSettingsStore } from '../store/settings-store.ts'
import {
  formatDistance,
  formatKmPerHour,
  formatKmPerSecond,
  formatMetres,
  formatRange,
  toFeet,
  toMiles,
} from './units.ts'

afterEach(() => useSettingsStore.getState().reset())

test('miles and feet are the exact lengths in the international agreement', () => {
  expect(toMiles(1.609344)).toBe(1)
  expect(toFeet(0.3048)).toBe(1)
})

test.each([
  [formatDistance, 12.34, '12.3 km', '7.7 miles'],
  [formatDistance, 35_786, '35,790 km', '22,240 miles'],
  [formatDistance, 384_400, '384,400 km', '238,900 miles'],
  [formatDistance, 149_597_871, '149.6 million km', '93.0 million miles'],
  // It is over a million kilometres, but not over a million miles.
  [formatDistance, 1_392_700, '1.4 million km', '865,400 miles'],
  [formatRange, 250, '250 km', '155 miles'],
  [formatMetres, 10_668, '10,700 m', '35,000 ft'],
  [formatMetres, 109, '109 m', '358 ft'],
  [formatKmPerHour, 833.4, '833 km/h', '518 mph'],
  [formatKmPerHour, 27_580, '27,600 km/h', '17,100 mph'],
  [formatKmPerSecond, 7.66, '7.7 km/s', '4.8 miles/s'],
])('%o: %d is %s or %s', (format, value, metric, imperial) => {
  expect(format(value, 'metric')).toBe(metric)
  expect(format(value, 'imperial')).toBe(imperial)
  // Without being told, it uses the choice in the settings.
  expect(format(value)).toBe(metric)
  useSettingsStore.getState().change({ units: 'imperial' })
  expect(format(value)).toBe(imperial)
})
