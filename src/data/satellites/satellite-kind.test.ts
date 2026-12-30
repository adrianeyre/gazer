import { expect, test } from 'vitest'
import { findKind } from './satellite-kind.ts'

// Names from CelesTrak's full catalogue and Bright List on 2026-12-29.
test.each([
  ['starlink', ['STARLINK-1008', 'STARLINK-36204']],
  [
    'navigation',
    [
      'NAVSTAR 56 (USA 180)',
      'COSMOS 2433 [GLONASS-M]',
      'COSMOS 2569 [GLONASS-K2]',
      'GSAT0101 (GALILEO-PFM)',
      'GSAT0234 (GALILEO 34)',
      'BEIDOU-2 IGSO-6',
      'BEIDOU-3 M1',
      'QZS-1R (MICHIBIKI-1R)',
      'IRNSS-1A',
      'NVS-01 (IRNSS-1J)',
    ],
  ],
  [
    'weather',
    [
      'NOAA 20 (JPSS-1)',
      'GOES 19',
      'EWS-G2 (GOES 15)',
      'METEOSAT-12 (MTG-I1)',
      'MTG-S1',
      'METOP-SGA1',
      'METEOR-M2 4',
      'HIMAWARI-9',
      'FENGYUN 4B',
      'DMSP 5D-3 F18 (USA 210)',
      'INSAT-3DR',
      'ELEKTRO-L 5',
      'ARKTIKA-M 1',
      'GEO-KOMPSAT-2A',
      'SENTINEL-3A',
      'CYGFM05',
      'TIANMU-1 03',
      'WSF-M',
      'TOMORROW-S1',
      'ARCTIC WEATHER SATELLITE',
    ],
  ],
  [
    'otherSatellites',
    [
      'HST',
      'ONEWEB-0012',
      'KUIPER-00008',
      'IRIDIUM 106',
      'SL-16 R/B',
      // Near misses: communications, the sea, other Russian satellites and a university's.
      'GSAT-8',
      'GSAT-30',
      'GEO-KOMPSAT-2B',
      'COSMOS 2428',
      'COSMOS 2510 (EKS 1)',
      'SUOMI-100',
      'SENTINEL-6A',
      // It is part of the ISS only by name.
      'ISS OBJECT YM',
      // Made up, in the way that CelesTrak names rockets and pieces.
      'METEOR-M 1 R/B',
      'STARLINK-1008 DEB',
    ],
  ],
] as const)('%s', (kind, names) => {
  for (const name of names) expect([name, findKind(name)]).toEqual([name, kind])
})
