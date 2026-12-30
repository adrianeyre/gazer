import { expect, test } from 'vitest'
import { featuresOf, PUBLIC_SITE } from './public-site.ts'

test('one setting switches planes on and off for the public site', () => {
  expect(featuresOf('public', { hasPlanes: true, hasRoutes: false }).hasPlanes).toBe(true)
  expect(featuresOf('public', { hasPlanes: false, hasRoutes: false }).hasPlanes).toBe(false)
})

test('the public site has planes, and no routes until they are free to use', () => {
  expect(featuresOf('public')).toEqual(PUBLIC_SITE)
  expect(PUBLIC_SITE).toEqual({ hasPlanes: true, hasRoutes: false })
})

test('without planes, there are no routes', () => {
  expect(featuresOf('public', { hasPlanes: false, hasRoutes: true }).hasRoutes).toBe(false)
})

test('a build for one’s own computer has both', () => {
  expect(featuresOf('production')).toEqual({ hasPlanes: true, hasRoutes: true })
})
