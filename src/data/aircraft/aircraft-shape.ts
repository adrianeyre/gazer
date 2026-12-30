import type { Aircraft } from './aircraft.ts'

/** The outlines Gazer has for aircraft. `generic` is for a type that it does not know. */
export type AircraftShape =
  'narrowbody' | 'widebody' | 'regional' | 'light' | 'helicopter' | 'generic'

/**
 * ICAO type codes by shape. A `*` stands for any ending. Business jets count as regional, because the
 * engines at the back and the tail are alike.
 */
const TYPE_CODES = {
  narrowbody: `
    A318 A319 A320 A321 A19N A20N A21N B37M B38M B39M B3XM B70* B712 B72* B73* B752 B753 BCS1 BCS3
    C919 DC8* DC9* E3CF E3TF E737 K35* MC23 MD8* MD90 P8 R135 T154 T204`,
  widebody: `
    A124 A225 A30B A306 A310 A33* A34* A35* A38* A3ST BLCF B74* B76* B77* B78* C5 C5M C17 DC10 E767
    IL76 IL86 IL96 K46A KC46 L101 MD11 VC25`,
  regional: `
    AT4* AT7* AN24 AN26 A148 A158 AJ27 B461 B462 B463 CN35 C27J C295 CRJ* DH8* D328 J328 E110 E120
    E135 E145 E170 E75* E190 E195 E290 E295 F27 F28 F50 F70 F100 JS31 JS32 JS41 RJ70 RJ85 RJ1H SB20
    SF34 SH33 SH36 SU95 YK40 YK42
    ASTR BE40 C25* C500 C501 C510 C525 C526 C550 C551 C55B C560 C56X C650 C68* C700 C750 CL30 CL35
    CL60 E35L E50P E545 E55P E550 EA50 F2TH F900 FA10 FA20 FA50 FA5X FA6X FA7X FA8X G150 G280 GA5C
    GA6C GA7C GA8C GALX GL5T GL6T GL7T GLEX GLF* H25* HA4T HDJT LJ* PC24 PRM1 SBR1 SF50 WW24`,
  light: `
    AA1 AA5 AC11 AC90 AC95 ACAM AN2 AP22 AT8T AS21 AT3 AUJ4 AUS5 B190 B350 BDOG BE10 BE18 BE19
    BE20 BE23 BE24 BE30 BE33 BE35 BE36 BE50 BE55 BE58 BE60 BE65 BE76 BE77 BE80 BE95 BE99 BE9L BE9T BL8
    BN2P BN2T BR23 BT36 C42 C72R C77R C82R C82S C82T C10T C120 C140 C150 C152 C162 C170 C172 C175 C177
    C180 C182 C185 C188 C190 C195 C205 C206 C207 C208 C210 C212 C240 C303 C310 C320 C335 C336 C337
    C340 C402 C404 C406 C414 C421 C425 C441 CH60 CH7A CH7B CHIP CP30 CRUZ CTLS CTSW COL3 COL4 D228
    DA20 DA40 DA42 DA50 DA62 DG* DHC1 DHC2 DHC3 DHC6 DIMO DR40 DV20 ECHO EV97 EVSS EXTR E200 E300
    EUPA FDCT FOX FURY G109 G115 G120 GA8 GLAS GLID GLST HUSK ICP J3 JAB2 JAB4 JABI JODL KODI
    LA4 LNC2 LNC4 LEG2 LS* M20* MCR1 MF17 MOR2 MU2 NAVI P06T P180 P208 P210 P28* P32* P34* P46* P60
    P68 PA11 PA12 PA18 PA20 PA22 PA23 PA24 PA25 PA27 PA30 PA31 PA32 PA34 PA36 PA38 PA44 PA46 PAY*
    PC12 PC21 PC6T PC7 PC9 PIAT PITS PIVI PNR2 PNR3 PULS R200 R300 RALL RF6 RV* S10S S12S S108 S22T
    S6RS SAVG SHRK SIRA SLG2 SLG4 SPIT SPOR SR20 SR22 ST75 SW2 SW3 SW4 T6 T34P T210 TAMP TAYB TB20
    TB21 TBM* TEX2 TMPR TOBA TRIN TRID TWEN ULAC VENT WT9 YK12 YK18 YK52 Z42 Z43`,
  helicopter: `
    A109 A119 A129 A139 A149 A169 A189 ALO2 ALO3 AS32 AS3B AS50 AS55 AS65 B06 B06T B105 B212 B214
    B222 B230 B407 B412 B427 B429 B430 B47G B47J B505 BK17 BSTP EC20 EC25 EC30 EC35 EC45 EC55 EC75
    EH10 EN28 EN48 EXPL G2CA GAZL H160 H269 H47 H500 H53 H53S H60 H64 KA27 KA32 KMAX LAMA LYNX MI2
    MI8 MI24 MI26 MI28 MI38 NH90 OH1 PUMA R22 R44 R66 S61 S61R S64 S76 S92 TIGR UH1 UH1Y V22 W3`,
}
const LISTED = ['narrowbody', 'widebody', 'regional', 'light', 'helicopter'] as const

const EXACT = new Map<string, AircraftShape>()
const BEGINNINGS: { text: string; shape: AircraftShape }[] = []
for (const shape of LISTED) {
  for (const code of TYPE_CODES[shape].trim().split(/\s+/)) {
    if (code.endsWith('*')) BEGINNINGS.push({ text: code.slice(0, -1), shape })
    else EXACT.set(code, shape)
  }
}

/** For a type that is not listed: the aircraft's own rough description of itself, if it sends one. */
const CATEGORIES: Partial<Record<string, AircraftShape>> = {
  A1: 'light',
  A2: 'regional',
  A3: 'narrowbody',
  A4: 'narrowbody',
  A5: 'widebody',
  A7: 'helicopter',
  B1: 'light',
  B4: 'light',
}

/** Chooses which outline to draw. */
export function findShape({
  typeCode,
  category,
}: Pick<Aircraft, 'typeCode' | 'category'>): AircraftShape {
  const code = typeCode?.toUpperCase() ?? ''
  return (
    EXACT.get(code) ??
    BEGINNINGS.find(({ text }) => code.startsWith(text))?.shape ??
    CATEGORIES[category?.toUpperCase() ?? ''] ??
    'generic'
  )
}
