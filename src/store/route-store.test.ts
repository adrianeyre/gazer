import { afterEach, expect, test, vi } from 'vitest'
import type { RouteProvider, UsualRoute } from '../data/aircraft/route.ts'
import { SourceError } from '../data/source.ts'
import { lookUpRoute, useRouteStore } from './route-store.ts'

const ROUTE: UsualRoute = { airline: 'Test Air', airports: [] }

afterEach(() => useRouteStore.setState(useRouteStore.getInitialState()))

function makeProvider(fetchRoute: RouteProvider['fetchRoute']) {
  return { name: 'Test', fetchRoute: vi.fn<RouteProvider['fetchRoute']>(fetchRoute) }
}

const known = (callsign: string) => useRouteStore.getState().routes.get(callsign)

test('a callsign is looked up once, even if it is picked out again before the answer comes', async () => {
  const provider = makeProvider(async () => ROUTE)
  await Promise.all([lookUpRoute('TST1', provider), lookUpRoute('TST1', provider)])
  await lookUpRoute('TST1', provider)
  expect(provider.fetchRoute.mock.calls).toEqual([['TST1']])
  expect(known('TST1')).toEqual(ROUTE)
})

test('each callsign has its own answer, whichever comes first', async () => {
  const slow = Promise.withResolvers<UsualRoute>()
  const first = lookUpRoute(
    'TST1',
    makeProvider(() => slow.promise),
  )
  await lookUpRoute(
    'TST2',
    makeProvider(async () => ROUTE),
  )
  slow.resolve({ ...ROUTE, airline: 'Slow Air' })
  await first
  expect(known('TST1')?.airline).toBe('Slow Air')
  expect(known('TST2')?.airline).toBe('Test Air')
})

test.each([
  ['no match', async () => null],
  ['a failure', () => Promise.reject(new SourceError('HTTP 500'))],
])('%s leaves nothing known, and is not asked about again', async (_, fetchRoute) => {
  const provider = makeProvider(fetchRoute)
  await lookUpRoute('TST1', provider)
  await lookUpRoute('TST1', provider)
  expect(provider.fetchRoute).toHaveBeenCalledTimes(1)
  expect(known('TST1')).toBeNull()
})

test('a mistake in our own code is not hidden', async () => {
  const provider = makeProvider(() => Promise.reject(new TypeError('bug')))
  await expect(lookUpRoute('TST1', provider)).rejects.toThrow('bug')
})
