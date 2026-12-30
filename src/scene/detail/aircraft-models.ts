import type { Aircraft } from '../../data/aircraft/aircraft.ts'
import { findShape, type AircraftShape } from '../../data/aircraft/aircraft-shape.ts'

/** The models in `src/data/detail/aircraft`, and the ICAO type codes that each is a model of. */
const EXACT = {
  a318: 'A318',
  a319: 'A319',
  a320: 'A320',
  a321: 'A321',
  a332: 'A332',
  a333: 'A333',
  a343: 'A343',
  a346: 'A346',
  a359: 'A359',
  a380: 'A388',
  ask21: 'AS21',
  atr42: 'AT43 AT44 AT45 AT46',
  b736: 'B736',
  b737: 'B737',
  b738: 'B738',
  b739: 'B739',
  b744: 'B744',
  b748: 'B748',
  b752: 'B752',
  b753: 'B753',
  b762: 'B762',
  b763: 'B763',
  b764: 'B764',
  b772: 'B772 B77L',
  b773: 'B773 B77W',
  b788: 'B788',
  b789: 'B789',
  bae146: 'B461 B462 B463',
  beluga: 'A3ST',
  citation: 'C550',
  crj700: 'CRJ7',
  crj900: 'CRJ9',
  cs100: 'BCS1',
  cs300: 'BCS3',
  e170: 'E170',
  e190: 'E190',
  heli: 'EC35',
  pa28: 'P28A P28B P28R P28S P28T P28U',
  q400: 'DH8D',
} as const
export type AircraftModel = keyof typeof EXACT

/** Newer, longer or shorter kinds of the same plane, which look much like the model. */
const CLOSE: Partial<Record<AircraftModel, string>> = {
  a319: 'A19N',
  a320: 'A20N',
  a321: 'A21N',
  a332: 'A338 A310 A306 A30B',
  a333: 'A339',
  a343: 'A342',
  a346: 'A345',
  a359: 'A35K',
  atr42: 'AT72 AT73 AT75 AT76',
  b737: 'B37M B733 B735',
  b738: 'B38M B734 P8 E737',
  b739: 'B39M B3XM',
  b744: 'B741 B742 B743 B74S BLCF VC25',
  b763: 'KC46 K46A E767',
  b789: 'B78X',
  bae146: 'RJ70 RJ85 RJ1H',
  crj700: 'CRJ1 CRJ2 E135 E145',
  crj900: 'CRJX',
  e170: 'E75L E75S E75',
  e190: 'E195 E290 E295',
  heli: 'EC45 EC30 EC20 EC55',
  q400: 'DH8A DH8B DH8C',
}

/** For everything else, by its shape. */
const BY_SHAPE: Record<AircraftShape, AircraftModel> = {
  narrowbody: 'a320',
  widebody: 'b772',
  regional: 'citation',
  light: 'pa28',
  helicopter: 'heli',
  generic: 'a320',
}
const TURBOPROPS = /^(AT4|AT7|AN2[46]|CN35|C27J|C295|D328|E110|E120|F27|F50|JS|SB20|SF34|SH3)/
const REGIONAL_JETS = /^(A148|A158|AJ27|F28|F70|F100|SU95)/
const GLIDERS = /^(AS2|DG|LS|DIMO|GLID|S10S|S12S|VENT|NIMB|DISC|DUOD|ARCU)/

const toCodes = (models: Partial<Record<AircraftModel, string>>) =>
  new Map(
    Object.entries(models).flatMap(([model, codes]) =>
      // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- the keys are the models
      codes.split(' ').map((code) => [code, model as AircraftModel] as const),
    ),
  )
const EXACT_CODES = toCodes(EXACT)
const CLOSE_CODES = toCodes(CLOSE)

export interface AircraftChoice {
  model: AircraftModel
  /** `type` is this very type, `like` is one much like it, and `unknown` is only a common plane. */
  match: 'type' | 'like' | 'unknown'
}

/** Chooses what to show for an aircraft. Its airline's own colours are never known. */
export function chooseAircraft(aircraft: Pick<Aircraft, 'typeCode' | 'category'>): AircraftChoice {
  const code = aircraft.typeCode?.toUpperCase() ?? ''
  const exact = EXACT_CODES.get(code)
  if (exact) return { model: exact, match: 'type' }
  const close = CLOSE_CODES.get(code)
  if (close) return { model: close, match: 'like' }
  const shape = findShape(aircraft)
  if (GLIDERS.test(code) || aircraft.category === 'B1') return { model: 'ask21', match: 'like' }
  if (TURBOPROPS.test(code)) return { model: 'atr42', match: 'like' }
  if (REGIONAL_JETS.test(code)) return { model: 'crj900', match: 'like' }
  return { model: BY_SHAPE[shape], match: shape === 'generic' ? 'unknown' : 'like' }
}
