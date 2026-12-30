import type { ContinentFacts } from '../src/data/landmarks/facts.ts'
import type { ContinentId, LandmarkId } from '../src/data/landmarks/landmarks.ts'
import type { ByHand, Corrections, Source } from './facts.ts'

/*
 * The facts that Wikidata lacks, has out of date or has wrong, each with where the right one comes
 * from. `pnpm gather-facts` puts them over what it gathers and never writes to this file. A fact that
 * is `null` is one that the land does not have. A Capital's `geonameId` is from GeoNames in each case.
 */

const FACTBOOK: Source = {
  name: 'The World Factbook, its last edition of February 2026, in the public domain',
  url: 'https://github.com/factbook/factbook.json',
}
const WORLD_BANK: Source = {
  name: 'World Bank Open Data, CC BY 4.0',
  url: 'https://data.worldbank.org/indicator',
}
const UN_POPULATION: Source = {
  name: 'United Nations, World Population Prospects 2024, CC BY 3.0 IGO',
  url: 'https://population.un.org/wpp/',
}
const UN_JERUSALEM: Source = {
  name: 'United Nations, resolutions 478 and 2334 of the Security Council',
  url: 'https://www.un.org/unispal/',
}
const US_CENSUS: Source = {
  name: 'United States Census Bureau, State Area Measurements',
  url: 'https://www.census.gov/geographies/reference-files/2010/geo/state-area.html',
}
const FRENCH_CONSTITUTION: Source = {
  name: 'Constitution of France, article 2',
  url: 'https://www.conseil-constitutionnel.fr/le-bloc-de-constitutionnalite/texte-integral-de-la-constitution-du-4-octobre-1958-en-vigueur',
}
const SOUTH_AFRICA: Source = {
  name: 'Constitution of South Africa, chapter 1, section 6',
  url: 'https://www.gov.za/documents/constitution/chapter-1-founding-provisions',
}
const ZIMBABWE: Source = {
  name: 'Constitution of Zimbabwe, section 6',
  url: 'https://www.constituteproject.org/constitution/Zimbabwe_2013',
}
const NORWEGIAN_POLAR: Source = {
  name: 'Norwegian Polar Institute, place names',
  url: 'https://placenames.npolar.no/?q=Beerenberg',
}
const UNINHABITED: Source = {
  name: 'Australian Antarctic Program: nobody lives there',
  url: 'https://www.antarctica.gov.au/antarctic-operations/stations/other-locations/heard-island/',
}
const wikipedia = (title: string): Source => ({
  name: `Wikipedia, ${title.replaceAll('_', ' ')}, and the sources it names`,
  url: `https://en.wikipedia.org/wiki/${title}`,
})
const WIKIPEDIA_HEIGHTS = wikipedia('List_of_elevation_extremes_by_country')
const WIKIPEDIA_FANSIPAN = wikipedia('Fansipan')
const WIKIPEDIA_KYRENIA = wikipedia('Kyrenia_Mountains')
const WIKIPEDIA_BQ = wikipedia('Caribbean_Netherlands')
const WIKIPEDIA_GQ = wikipedia('Ciudad_de_la_Paz')
const WIKIPEDIA_NCYPRUS = wikipedia('North_Nicosia')
const WIKIPEDIA_SOMALILAND = wikipedia('Somaliland_shilling')
const BURKINA = wikipedia('Languages_of_Burkina_Faso')
const NIGER = wikipedia('Languages_of_Niger')
const TAIWAN_LANGUAGES = wikipedia('Languages_of_Taiwan')
const MONT_BLANC = wikipedia('Mont_Blanc')
const VAALSERBERG = wikipedia('Vaalserberg')

const from = <T>(source: Source, value: T): ByHand<T> => ({ value, source })

// prettier-ignore
export const LANDS_BY_HAND: Record<LandmarkId, Corrections> = {
  BY: {
    highest: from(FACTBOOK, { name: 'Dzyarzhynskaya Hara', heightM: 345 }),
  },
  AR: {
    highest: from(WIKIPEDIA_HEIGHTS, { name: 'Aconcagua', heightM: 6961 }),
  },
  AF: {
    population: from(WORLD_BANK, { count: 43_840_000, year: 2025 }),
    languages: from(FACTBOOK, ['Dari', 'Pashto']),
  },
  AL: {
    population: from(WORLD_BANK, { count: 2_350_000, year: 2025 }),
  },
  DZ: {
    highest: from(FACTBOOK, { name: 'Mount Tahat', heightM: 2908 }),
  },
  AD: {
    population: from(WORLD_BANK, { count: 82_900, year: 2025 }),
  },
  AO: {
    population: from(WORLD_BANK, { count: 39_040_000, year: 2025 }),
  },
  AG: {
    population: from(WORLD_BANK, { count: 94_210, year: 2025 }),
    languages: from(FACTBOOK, ['English']),
  },
  AM: {
    population: from(WORLD_BANK, { count: 3_087_000, year: 2025 }),
  },
  AU: {
    highest: from(FACTBOOK, { name: 'Mount Kosciuszko', heightM: 2228 }),
  },
  AT: {
    languages: from(FACTBOOK, ['German']),
  },
  AZ: {
    highest: from(FACTBOOK, { name: 'Mount Bazardüzü', heightM: 4466 }),
    languages: from(FACTBOOK, ['Azerbaijani']),
  },
  BB: {
    languages: from(FACTBOOK, ['English']),
    population: from(WORLD_BANK, { count: 282_600, year: 2025 }),
    areaKm2: from(FACTBOOK, 430),
  },
  BJ: {
    capitals: from(FACTBOOK, [{ name: 'Porto-Novo', role: 'official', geonameId: 2_392_087 }, { name: 'Cotonou', role: 'government', geonameId: 2_394_819 }]),
  },
  BT: {
    currencies: from(FACTBOOK, ['Bhutanese ngultrum', 'Indian rupee']),
  },
  BO: {
    languages: from(FACTBOOK, ['Aymara', 'Guarani', 'Quechua', 'Spanish']),
    capitals: from(FACTBOOK, [{ name: 'Sucre', role: 'official', geonameId: 3_903_987 }, { name: 'La Paz', role: 'government', geonameId: 3_911_925 }]),
  },
  BA: {
    population: from(WORLD_BANK, { count: 3_140_000, year: 2025 }),
    areaKm2: from(FACTBOOK, 51_197),
  },
  BW: {
    languages: from(FACTBOOK, ['English', 'Setswana']),
  },
  BF: {
    languages: from(BURKINA, ['Bissa', 'Dyula', 'Fula', 'Mooré']),
  },
  BI: {
    languages: from(FACTBOOK, ['English', 'French', 'Kirundi']),
  },
  CV: {
    population: from(WORLD_BANK, { count: 527_300, year: 2025 }),
    languages: from(FACTBOOK, ['Portuguese']),
  },
  CM: {
    population: from(WORLD_BANK, { count: 29_880_000, year: 2025 }),
    highest: from(FACTBOOK, { name: 'Mount Cameroon', heightM: 4045 }),
  },
  CA: {
    population: from(WORLD_BANK, { count: 41_650_000, year: 2025 }),
  },
  CF: {
    population: from(WORLD_BANK, { count: 5_513_000, year: 2025 }),
    languages: from(FACTBOOK, ['French', 'Sango']),
  },
  TD: {
    population: from(WORLD_BANK, { count: 21_000_000, year: 2025 }),
  },
  CN: {
    highest: from(FACTBOOK, { name: 'Mount Everest', heightM: 8849 }),
    languages: from(FACTBOOK, ['Mandarin Chinese']),
  },
  CO: {
    highest: from(FACTBOOK, { name: 'Pico Cristóbal Colón', heightM: 5730 }),
  },
  KM: {
    areaKm2: from(WORLD_BANK, 1861),
  },
  CI: {
    capitals: from(FACTBOOK, [{ name: 'Yamoussoukro', role: 'official', geonameId: 2_279_755 }, { name: 'Abidjan', role: 'government', geonameId: 2_293_538 }]),
  },
  CZ: {
    languages: from(FACTBOOK, ['Czech']),
    currencies: from(FACTBOOK, ['Czech koruna']),
  },
  DK: {
    languages: from(FACTBOOK, ['Danish']),
  },
  DM: {
    population: from(WORLD_BANK, { count: 65_870, year: 2025 }),
  },
  DO: {
    population: from(WORLD_BANK, { count: 11_520_000, year: 2025 }),
  },
  CD: {
    population: from(WORLD_BANK, { count: 112_800_000, year: 2025 }),
  },
  EC: {
    population: from(WORLD_BANK, { count: 18_290_000, year: 2025 }),
    languages: from(FACTBOOK, ['Kichwa', 'Shuar', 'Spanish']),
  },
  EG: {
    highest: from(FACTBOOK, { name: 'Mount Catherine', heightM: 2629 }),
  },
  SV: {
    population: from(WORLD_BANK, { count: 6_366_000, year: 2025 }),
    currencies: from(FACTBOOK, ['US dollar']),
  },
  GQ: {
    capitals: from(WIKIPEDIA_GQ, [{ name: 'Ciudad de la Paz', geonameId: 12_226_438 }]),
  },
  ER: {
    population: from(WORLD_BANK, { count: 3_607_000, year: 2025 }),
    highest: from(FACTBOOK, { name: 'Emba Soira', heightM: 3018 }),
  },
  SZ: {
    capitals: from(FACTBOOK, [{ name: 'Mbabane', role: 'government', geonameId: 934_985 }, { name: 'Lobamba', role: 'parliament', geonameId: 935_048 }]),
  },
  ET: {
    population: from(WORLD_BANK, { count: 135_500_000, year: 2025 }),
    areaKm2: from(FACTBOOK, 1_104_300),
  },
  FJ: {
    population: from(WORLD_BANK, { count: 933_200, year: 2025 }),
    languages: from(FACTBOOK, ['English', 'Fiji Hindi', 'iTaukei']),
  },
  FI: {
    areaKm2: from(FACTBOOK, 338_145),
    highest: from(WIKIPEDIA_HEIGHTS, { name: 'Halti', heightM: 1324 }),
  },
  FR: {
    highest: from(MONT_BLANC, { name: 'Mont Blanc', heightM: 4806 }),
    currencies: from(FACTBOOK, ['euro']),
  },
  GA: {
    population: from(WORLD_BANK, { count: 2_593_000, year: 2025 }),
  },
  GM: {
    population: from(WORLD_BANK, { count: 2_822_000, year: 2025 }),
    highest: from(FACTBOOK, { name: 'A hill near Sabi', heightM: 63 }),
  },
  GH: {
    population: from(WORLD_BANK, { count: 35_060_000, year: 2025 }),
    highest: from(FACTBOOK, { name: 'Mount Afadja', heightM: 885 }),
  },
  GD: {
    languages: from(FACTBOOK, ['English']),
  },
  GT: {
    population: from(WORLD_BANK, { count: 18_690_000, year: 2025 }),
    highest: from(FACTBOOK, { name: 'Volcán Tajumulco', heightM: 4220 }),
  },
  GN: {
    population: from(WORLD_BANK, { count: 15_100_000, year: 2025 }),
    languages: from(FACTBOOK, ['French']),
  },
  GW: {
    population: from(WORLD_BANK, { count: 2_250_000, year: 2025 }),
    highest: from(FACTBOOK, { name: 'Dongol Ronde', heightM: 277 }),
  },
  GY: {
    population: from(WORLD_BANK, { count: 836_000, year: 2025 }),
  },
  HT: {
    population: from(WORLD_BANK, { count: 11_910_000, year: 2025 }),
  },
  HN: {
    population: from(WORLD_BANK, { count: 11_010_000, year: 2025 }),
  },
  IS: {
    population: from(WORLD_BANK, { count: 391_900, year: 2025 }),
  },
  IN: {
    population: from(WORLD_BANK, { count: 1_464_000_000, year: 2025 }),
  },
  IR: {
    highest: from(FACTBOOK, { name: 'Mount Damavand', heightM: 5625 }),
  },
  IQ: {
    population: from(WORLD_BANK, { count: 47_020_000, year: 2025 }),
  },
  IE: {
    population: from(WORLD_BANK, { count: 5_475_000, year: 2025 }),
    languages: from(FACTBOOK, ['English', 'Irish']),
  },
  IL: {
    languages: from(FACTBOOK, ['Hebrew']),
    capitals: from(UN_JERUSALEM, [{ name: 'Jerusalem', role: 'unsettled', geonameId: 281_184 }]),
  },
  IT: {
    highest: from(MONT_BLANC, { name: 'Mont Blanc', heightM: 4806 }),
  },
  JM: {
    population: from(WORLD_BANK, { count: 2_837_000, year: 2025 }),
    languages: from(FACTBOOK, ['English']),
  },
  JO: {
    population: from(WORLD_BANK, { count: 11_520_000, year: 2025 }),
  },
  KE: {
    population: from(WORLD_BANK, { count: 57_530_000, year: 2025 }),
  },
  KI: {
    currencies: from(FACTBOOK, ['Australian dollar']),
    capitals: from(FACTBOOK, [{ name: 'South Tarawa', geonameId: 2_110_257 }]),
  },
  KW: {
    population: from(WORLD_BANK, { count: 4_865_000, year: 2025 }),
    highest: from(FACTBOOK, { name: 'High ground near Al-Salmi', heightM: 300 }),
  },
  LA: {
    population: from(WORLD_BANK, { count: 7_873_000, year: 2025 }),
  },
  LV: {
    areaKm2: from(FACTBOOK, 64_589),
  },
  LB: {
    population: from(WORLD_BANK, { count: 5_849_000, year: 2025 }),
  },
  LS: {
    population: from(WORLD_BANK, { count: 2_363_000, year: 2025 }),
    languages: from(FACTBOOK, ['English', 'Sesotho']),
    currencies: from(FACTBOOK, ['Lesotho loti', 'South African rand']),
  },
  LR: {
    population: from(WORLD_BANK, { count: 5_731_000, year: 2025 }),
  },
  LY: {
    population: from(WORLD_BANK, { count: 7_459_000, year: 2025 }),
  },
  LI: {
    population: from(WORLD_BANK, { count: 41_060, year: 2025 }),
  },
  MW: {
    population: from(WORLD_BANK, { count: 22_220_000, year: 2025 }),
    languages: from(FACTBOOK, ['Chichewa', 'English']),
  },
  MY: {
    capitals: from(FACTBOOK, [{ name: 'Kuala Lumpur', role: 'official', geonameId: 1_735_161 }, { name: 'Putrajaya', role: 'government', geonameId: 6_697_380 }]),
  },
  MV: {
    population: from(WORLD_BANK, { count: 529_700, year: 2025 }),
    highest: from(FACTBOOK, { name: 'A dune on Villingili Island', heightM: 5 }),
  },
  ML: {
    population: from(WORLD_BANK, { count: 25_200_000, year: 2025 }),
  },
  MH: {
    population: from(WORLD_BANK, { count: 36_280, year: 2025 }),
    currencies: from(FACTBOOK, ['US dollar']),
  },
  MR: {
    population: from(WORLD_BANK, { count: 5_315_000, year: 2025 }),
  },
  MU: {
    population: from(WORLD_BANK, { count: 1_244_000, year: 2025 }),
  },
  MX: {
    languages: from(FACTBOOK, ['Spanish']),
  },
  FM: {
    population: from(WORLD_BANK, { count: 113_700, year: 2025 }),
  },
  MZ: {
    population: from(WORLD_BANK, { count: 35_630_000, year: 2025 }),
  },
  MM: {
    population: from(WORLD_BANK, { count: 54_850_000, year: 2025 }),
  },
  NA: {
    population: from(WORLD_BANK, { count: 3_093_000, year: 2025 }),
    currencies: from(FACTBOOK, ['Namibian dollar', 'South African rand']),
  },
  NR: {
    population: from(WORLD_BANK, { count: 12_020, year: 2025 }),
    capitals: from(FACTBOOK, [{ name: 'Yaren', role: 'unofficial', geonameId: 7_626_461 }]),
  },
  NP: {
    highest: from(FACTBOOK, { name: 'Mount Everest', heightM: 8849 }),
  },
  NL: {
    population: from(WORLD_BANK, { count: 18_090_000, year: 2025 }),
    areaKm2: from(FACTBOOK, 41_543),
    highest: from(VAALSERBERG, { name: 'Vaalserberg', heightM: 323 }),
    currencies: from(FACTBOOK, ['euro']),
    capitals: from(FACTBOOK, [{ name: 'Amsterdam', role: 'official', geonameId: 2_759_794 }, { name: 'The Hague', role: 'government', geonameId: 2_747_373 }]),
  },
  NZ: {
    languages: from(FACTBOOK, ['English', 'Māori', 'New Zealand Sign Language']),
  },
  NI: {
    population: from(WORLD_BANK, { count: 7_008_000, year: 2025 }),
    areaKm2: from(FACTBOOK, 130_370),
  },
  NE: {
    population: from(WORLD_BANK, { count: 27_920_000, year: 2025 }),
    languages: from(NIGER, ['Hausa']),
  },
  NG: {
    population: from(WORLD_BANK, { count: 237_500_000, year: 2025 }),
  },
  KP: {
    languages: from(FACTBOOK, ['Korean']),
  },
  NO: {
    areaKm2: from(FACTBOOK, 323_802),
    languages: from(FACTBOOK, ['Norwegian Bokmål', 'Norwegian Nynorsk', 'Sami']),
  },
  OM: {
    population: from(WORLD_BANK, { count: 5_495_000, year: 2025 }),
  },
  PW: {
    population: from(WORLD_BANK, { count: 17_660, year: 2025 }),
    languages: from(FACTBOOK, ['English', 'Palauan']),
  },
  PS: {
    currencies: from(FACTBOOK, ['Israeli new shekel']),
    capitals: from(UN_JERUSALEM, [{ name: 'East Jerusalem', role: 'claimed', geonameId: 7_303_419 }, { name: 'Ramallah', role: 'government', geonameId: 282_239 }]),
  },
  PA: {
    areaKm2: from(FACTBOOK, 75_420),
    currencies: from(FACTBOOK, ['Panamanian balboa', 'US dollar']),
  },
  PG: {
    population: from(WORLD_BANK, { count: 10_760_000, year: 2025 }),
    areaKm2: from(FACTBOOK, 462_840),
    languages: from(FACTBOOK, ['English', 'Hiri Motu', 'Tok Pisin']),
  },
  PY: {
    population: from(WORLD_BANK, { count: 7_013_000, year: 2025 }),
  },
  PH: {
    areaKm2: from(FACTBOOK, 300_000),
    languages: from(FACTBOOK, ['English', 'Filipino']),
  },
  PL: {
    currencies: from(FACTBOOK, ['Polish zloty']),
  },
  PT: {
    population: from(WORLD_BANK, { count: 11_410_000, year: 2025 }),
  },
  QA: {
    population: from(WORLD_BANK, { count: 2_873_000, year: 2025 }),
  },
  CG: {
    population: from(WORLD_BANK, { count: 6_484_000, year: 2025 }),
  },
  KN: {
    areaKm2: from(FACTBOOK, 261),
  },
  LC: {
    population: from(WORLD_BANK, { count: 180_100, year: 2025 }),
  },
  VC: {
    population: from(WORLD_BANK, { count: 99_920, year: 2025 }),
    highest: from(FACTBOOK, { name: 'La Soufrière', heightM: 1234 }),
  },
  WS: {
    population: from(WORLD_BANK, { count: 219_300, year: 2025 }),
  },
  SM: {
    highest: from(FACTBOOK, { name: 'Monte Titano', heightM: 739 }),
    languages: from(FACTBOOK, ['Italian']),
  },
  ST: {
    population: from(WORLD_BANK, { count: 240_300, year: 2025 }),
    capitals: from(FACTBOOK, [{ name: 'São Tomé', geonameId: 2_410_763 }]),
  },
  SA: {
    population: from(WORLD_BANK, { count: 36_970_000, year: 2025 }),
    areaKm2: from(FACTBOOK, 2_149_690),
    highest: from(FACTBOOK, { name: 'The Sarawat Mountains', heightM: 3000 }),
  },
  SN: {
    population: from(WORLD_BANK, { count: 18_930_000, year: 2025 }),
    highest: from(FACTBOOK, { name: 'A hill near Népen Diakha', heightM: 648 }),
    languages: from(FACTBOOK, ['French']),
  },
  RS: {
    areaKm2: from(FACTBOOK, 77_474),
    highest: from(FACTBOOK, { name: 'Midžor', heightM: 2169 }),
  },
  SL: {
    population: from(WORLD_BANK, { count: 8_820_000, year: 2025 }),
    languages: from(FACTBOOK, ['English']),
  },
  SG: {
    languages: from(FACTBOOK, ['English', 'Malay', 'Mandarin Chinese', 'Tamil']),
  },
  SK: {
    highest: from(FACTBOOK, { name: 'Gerlachovský štít', heightM: 2655 }),
  },
  SI: {
    population: from(WORLD_BANK, { count: 2_133_000, year: 2025 }),
  },
  SB: {
    population: from(WORLD_BANK, { count: 838_600, year: 2025 }),
    areaKm2: from(FACTBOOK, 28_896),
  },
  SO: {
    population: from(WORLD_BANK, { count: 19_650_000, year: 2025 }),
    languages: from(FACTBOOK, ['Arabic', 'Somali']),
  },
  ZA: {
    languages: from(SOUTH_AFRICA, ['Afrikaans', 'English', 'Ndebele', 'Northern Sotho', 'Sesotho', 'South African Sign Language', 'Swazi', 'Tsonga', 'Tswana', 'Venda', 'Xhosa', 'Zulu']),
    capitals: from(FACTBOOK, [{ name: 'Pretoria', role: 'government', geonameId: 964_137 }, { name: 'Cape Town', role: 'parliament', geonameId: 3_369_157 }, { name: 'Bloemfontein', role: 'courts', geonameId: 1_018_725 }]),
  },
  KR: {
    population: from(WORLD_BANK, { count: 51_680_000, year: 2025 }),
    languages: from(FACTBOOK, ['Korean']),
  },
  SS: {
    population: from(WORLD_BANK, { count: 12_190_000, year: 2025 }),
  },
  ES: {
    languages: from(FACTBOOK, ['Basque', 'Catalan', 'Galician', 'Spanish']),
  },
  LK: {
    population: from(WORLD_BANK, { count: 21_760_000, year: 2025 }),
    capitals: from(FACTBOOK, [{ name: 'Sri Jayawardenepura Kotte', role: 'official', geonameId: 1_238_992 }, { name: 'Colombo', role: 'government', geonameId: 1_248_991 }]),
  },
  SD: {
    population: from(WORLD_BANK, { count: 51_660_000, year: 2025 }),
  },
  SR: {
    population: from(WORLD_BANK, { count: 639_800, year: 2025 }),
  },
  SE: {
    highest: from(WIKIPEDIA_HEIGHTS, { name: 'Kebnekaise', heightM: 2097 }),
  },
  SY: {
    population: from(WORLD_BANK, { count: 25_730_000, year: 2025 }),
  },
  TJ: {
    population: from(WORLD_BANK, { count: 10_790_000, year: 2025 }),
  },
  TZ: {
    highest: from(FACTBOOK, { name: 'Kilimanjaro', heightM: 5895 }),
    population: from(WORLD_BANK, { count: 70_550_000, year: 2025 }),
  },
  TH: {
    population: from(WORLD_BANK, { count: 71_620_000, year: 2025 }),
  },
  TL: {
    currencies: from(FACTBOOK, ['US dollar']),
  },
  TG: {
    population: from(WORLD_BANK, { count: 8_592_000, year: 2025 }),
  },
  TO: {
    population: from(WORLD_BANK, { count: 103_700, year: 2025 }),
  },
  TT: {
    population: from(WORLD_BANK, { count: 1_368_000, year: 2025 }),
  },
  TN: {
    population: from(WORLD_BANK, { count: 12_350_000, year: 2025 }),
  },
  TM: {
    population: from(WORLD_BANK, { count: 7_619_000, year: 2025 }),
  },
  TV: {
    population: from(WORLD_BANK, { count: 9492, year: 2025 }),
    highest: from(FACTBOOK, { name: 'A dune', heightM: 5 }),
    currencies: from(FACTBOOK, ['Australian dollar']),
  },
  UG: {
    population: from(WORLD_BANK, { count: 51_380_000, year: 2025 }),
  },
  UA: {
    population: from(WORLD_BANK, { count: 38_980_000, year: 2025 }),
  },
  AE: {
    population: from(WORLD_BANK, { count: 11_510_000, year: 2025 }),
  },
  GB: {
    highest: from(FACTBOOK, { name: 'Ben Nevis', heightM: 1345 }),
  },
  US: {
    languages: from(FACTBOOK, ['English']),
  },
  UY: {
    languages: from(FACTBOOK, ['Spanish']),
  },
  UZ: {
    population: from(WORLD_BANK, { count: 37_050_000, year: 2025 }),
    languages: from(FACTBOOK, ['Uzbek']),
  },
  VU: {
    population: from(WORLD_BANK, { count: 335_200, year: 2025 }),
  },
  VA: {
    population: from(UN_POPULATION, { count: 501, year: 2025 }),
  },
  VE: {
    population: from(WORLD_BANK, { count: 28_520_000, year: 2025 }),
    languages: from(FACTBOOK, ['Spanish']),
  },
  VN: {
    population: from(WORLD_BANK, { count: 101_600_000, year: 2025 }),
    highest: from(WIKIPEDIA_FANSIPAN, { name: 'Fansipan', heightM: 3147 }),
  },
  YE: {
    population: from(WORLD_BANK, { count: 41_770_000, year: 2025 }),
    areaKm2: from(FACTBOOK, 527_968),
    capitals: from(FACTBOOK, [{ name: 'Sanaa', role: 'official', geonameId: 71_137 }, { name: 'Aden', role: 'temporary', geonameId: 415_189 }]),
  },
  ZM: {
    population: from(WORLD_BANK, { count: 21_910_000, year: 2025 }),
  },
  ZW: {
    population: from(WORLD_BANK, { count: 16_950_000, year: 2025 }),
    languages: from(ZIMBABWE, ['Barwe', 'Chewa', 'English', 'Kalanga', 'Khoisan languages', 'Nambya', 'Ndau', 'Ndebele', 'Shangani', 'Shona', 'Sotho', 'Tonga', 'Tswana', 'Venda', 'Xhosa', 'Zimbabwean Sign Language']),
    currencies: from(FACTBOOK, ['Zimbabwean gold', 'US dollar']),
  },
  AS: {
    population: from(WORLD_BANK, { count: 46_030, year: 2025 }),
  },
  AI: {
    population: from(UN_POPULATION, { count: 14_730, year: 2025 }),
    highest: from(FACTBOOK, { name: 'Crocus Hill', heightM: 73 }),
  },
  BM: {
    areaKm2: from(FACTBOOK, 54),
    highest: from(FACTBOOK, { name: 'Town Hill', heightM: 79 }),
  },
  IO: {
    highest: from(FACTBOOK, { name: 'Dunes on Diego Garcia', heightM: 9 }),
    currencies: from(FACTBOOK, ['US dollar']),
  },
  VG: {
    highest: from(FACTBOOK, { name: 'Mount Sage', heightM: 521 }),
  },
  BQ: {
    population: from(UN_POPULATION, { count: 31_340, year: 2025 }),
    highest: from(WIKIPEDIA_HEIGHTS, { name: 'Mount Scenery, Saba', heightM: 870 }),
    capitals: from(WIKIPEDIA_BQ, [{ name: 'Kralendijk', role: 'mainTown', geonameId: 3_513_563 }]),
  },
  KY: {
    population: from(WORLD_BANK, { count: 75_840, year: 2025 }),
    highest: from(FACTBOOK, { name: 'The Bluff, Cayman Brac', heightM: 50 }),
  },
  CX: {
    highest: from(FACTBOOK, { name: 'Murray Hill', heightM: 361 }),
  },
  CC: {
    highest: from(FACTBOOK, { name: 'South Point, South Island', heightM: 9 }),
  },
  CK: {
    population: from(UN_POPULATION, { count: 13_260, year: 2025 }),
    areaKm2: from(FACTBOOK, 236),
    currencies: from(FACTBOOK, ['New Zealand dollar']),
    capitals: from(FACTBOOK, [{ name: 'Avarua', geonameId: 4_035_715 }]),
  },
  CW: {
    highest: from(WIKIPEDIA_HEIGHTS, { name: 'Christoffelberg', heightM: 372 }),
  },
  FK: {
    population: from(UN_POPULATION, { count: 3469, year: 2025 }),
    languages: from(FACTBOOK, ['English']),
  },
  FO: {
    currencies: from(FACTBOOK, ['Danish krone']),
  },
  GF: {
    highest: from(WIKIPEDIA_HEIGHTS, { name: "Bellevue de l'Inini", heightM: 851 }),
    languages: from(FRENCH_CONSTITUTION, ['French']),
  },
  PF: {
    languages: from(FACTBOOK, ['French', 'Tahitian']),
  },
  TF: {
    languages: from(FACTBOOK, ['French']),
    capitals: from(FACTBOOK, [{ name: 'Port-aux-Français', role: 'mainTown', geonameId: 1_546_102 }]),
  },
  GL: {
    languages: from(FACTBOOK, ['Greenlandic']),
  },
  GP: {
    languages: from(FRENCH_CONSTITUTION, ['French']),
  },
  GU: {
    population: from(WORLD_BANK, { count: 169_000, year: 2025 }),
    highest: from(FACTBOOK, { name: 'Mount Lamlam', heightM: 406 }),
  },
  GG: {
    population: from(UN_POPULATION, { count: 64_480, year: 2025 }),
    highest: from(FACTBOOK, { name: 'Le Moulin, Sark', heightM: 114 }),
    currencies: from(FACTBOOK, ['British pound']),
  },
  HM: {
    currencies: from(UNINHABITED, null),
    languages: from(UNINHABITED, null),
  },
  HK: {
    areaKm2: from(FACTBOOK, 1108),
    languages: from(FACTBOOK, ['Cantonese', 'English', 'Mandarin Chinese']),
  },
  IM: {
    currencies: from(FACTBOOK, ['British pound']),
  },
  JE: {
    highest: from(FACTBOOK, { name: 'Les Platons', heightM: 136 }),
    languages: from(FACTBOOK, ['English', 'French']),
    currencies: from(FACTBOOK, ['British pound']),
  },
  XK: {
    highest: from(WIKIPEDIA_HEIGHTS, { name: 'Velika Rudoka', heightM: 2660 }),
  },
  MO: {
    areaKm2: from(WORLD_BANK, 33),
    languages: from(FACTBOOK, ['Cantonese', 'Portuguese']),
    currencies: from(FACTBOOK, ['Macanese pataca']),
  },
  MQ: {
    population: from(UN_POPULATION, { count: 340_400, year: 2025 }),
    languages: from(FRENCH_CONSTITUTION, ['French']),
  },
  YT: {
    languages: from(FRENCH_CONSTITUTION, ['French']),
  },
  MS: {
    population: from(UN_POPULATION, { count: 4359, year: 2025 }),
    highest: from(FACTBOOK, { name: 'The Soufrière Hills volcano', heightM: 1050 }),
    capitals: from(FACTBOOK, [{ name: 'Plymouth', role: 'official', geonameId: 3_578_069 }, { name: 'Brades', role: 'temporary', geonameId: 7_266_440 }]),
  },
  NC: {
    population: from(WORLD_BANK, { count: 295_300, year: 2025 }),
    highest: from(FACTBOOK, { name: 'Mont Panié', heightM: 1628 }),
  },
  NU: {
    highest: from(FACTBOOK, { name: 'High ground near Hikutavake', heightM: 80 }),
    currencies: from(FACTBOOK, ['New Zealand dollar']),
  },
  NF: {
    highest: from(FACTBOOK, { name: 'Mount Bates', heightM: 319 }),
  },
  'northern-cyprus': {
    highest: from(WIKIPEDIA_KYRENIA, { name: 'Mount Selvili (Kyparissovouno)', heightM: 1024 }),
    capitals: from(WIKIPEDIA_NCYPRUS, [{ name: 'North Nicosia' }]),
  },
  MP: {
    population: from(WORLD_BANK, { count: 43_540, year: 2025 }),
    highest: from(FACTBOOK, { name: 'Mount Agrihan', heightM: 965 }),
  },
  PN: {
    population: from(FACTBOOK, { count: 50, year: 2025 }),
    highest: from(FACTBOOK, { name: 'Palwala Valley Point', heightM: 347 }),
    currencies: from(FACTBOOK, ['New Zealand dollar']),
  },
  BL: {
    population: from(UN_POPULATION, { count: 11_410, year: 2025 }),
  },
  SH: {
    population: from(UN_POPULATION, { count: 5197, year: 2025 }),
    currencies: from(FACTBOOK, ['Saint Helena pound', 'British pound']),
  },
  MF: {
    population: from(WORLD_BANK, { count: 24_940, year: 2025 }),
    languages: from(FACTBOOK, ['French']),
  },
  PM: {
    population: from(UN_POPULATION, { count: 5574, year: 2025 }),
  },
  SX: {
    highest: from(WIKIPEDIA_HEIGHTS, { name: 'High ground beside Flagstaff Peak', heightM: 383 }),
  },
  somaliland: {
    currencies: from(WIKIPEDIA_SOMALILAND, ['Somaliland shilling']),
  },
  GS: {
    areaKm2: from(FACTBOOK, 3903),
    currencies: from(FACTBOOK, ['British pound']),
    capitals: from(FACTBOOK, [{ name: 'King Edward Point', role: 'mainTown' }]),
  },
  SJ: {
    highest: from(NORWEGIAN_POLAR, { name: 'Beerenberg, Jan Mayen', heightM: 2277 }),
    capitals: from(FACTBOOK, [{ name: 'Longyearbyen', role: 'mainTown', geonameId: 2_729_907 }]),
  },
  TW: {
    languages: from(TAIWAN_LANGUAGES, ['Hakka', 'Indigenous languages', 'Mandarin Chinese', 'Taiwanese Hokkien']),
  },
  TK: {
    population: from(UN_POPULATION, { count: 2608, year: 2025 }),
    highest: from(FACTBOOK, { name: 'A dune', heightM: 5 }),
  },
  TC: {
    areaKm2: from(FACTBOOK, 948),
  },
  VI: {
    population: from(WORLD_BANK, { count: 103_800, year: 2025 }),
    areaKm2: from(US_CENSUS, 346),
  },
  WF: {
    population: from(UN_POPULATION, { count: 11_190, year: 2025 }),
    highest: from(FACTBOOK, { name: 'Mont Puke, Futuna', heightM: 522 }),
  },
  EH: {
    highest: from(FACTBOOK, { name: 'High ground in the north', heightM: 805 }),
    languages: from(FACTBOOK, ['Arabic', 'Spanish']),
    currencies: from(FACTBOOK, ['Moroccan dirham']),
    capitals: from(FACTBOOK, [{ name: 'Laayoune', role: 'mainTown', geonameId: 2_462_881 }]),
  },
}

/** Borders too short for the 1:50m map to show, or on islands it leaves out. */
export const NEIGHBOURS_BY_HAND: ByHand<readonly [LandmarkId, LandmarkId]>[] = [
  from(FACTBOOK, ['BW', 'ZM']),
  // At Ceuta and Melilla.
  from(FACTBOOK, ['ES', 'MA']),
  // On Hans Island, since 2022.
  from(FACTBOOK, ['CA', 'GL']),
]

/**
 * The GeoNames number of each Capital for which Wikidata has the number of the area around it instead.
 * From https://download.geonames.org/export/dump/, CC BY 4.0.
 */
export const CAPITAL_GEONAMES: Record<LandmarkId, number> = {
  AM: 616_052,
  AZ: 587_084,
  ET: 344_979,
  FR: 2_988_507,
  DE: 2_950_159,
  GT: 3_598_132,
  GW: 2_374_775,
  HT: 3_718_426,
  IS: 3_413_829,
  ID: 1_642_911,
  JP: 1_850_147,
  KG: 1_528_675,
  LI: 3_042_030,
  ML: 2_460_596,
  MT: 2_562_305,
  MX: 3_530_597,
  MC: 2_993_458,
  KP: 1_871_859,
  RU: 524_901,
  SM: 3_168_070,
  SG: 1_880_252,
  ES: 3_117_735,
  CH: 2_661_552,
  TJ: 1_221_874,
  TH: 1_609_350,
  US: 4_140_963,
  UZ: 1_512_569,
  VA: 6_691_831,
  ZW: 890_299,
  AX: 3_041_732,
  BM: 3_573_197,
  CC: 7_304_591,
  GG: 3_042_287,
  MQ: 3_570_675,
}

/** The Capital's time zone, for each land with several, or where CLDR's first is another city's. */
export const CAPITAL_ZONES: Record<LandmarkId, string> = {
  AR: 'America/Argentina/Buenos_Aires',
  AU: 'Australia/Sydney',
  BR: 'America/Sao_Paulo',
  CA: 'America/Toronto',
  CD: 'Africa/Kinshasa',
  CL: 'America/Santiago',
  EC: 'America/Guayaquil',
  ES: 'Europe/Madrid',
  FM: 'Pacific/Pohnpei',
  GL: 'America/Nuuk',
  ID: 'Asia/Jakarta',
  KI: 'Pacific/Tarawa',
  MN: 'Asia/Ulaanbaatar',
  MX: 'America/Mexico_City',
  NZ: 'Pacific/Auckland',
  PF: 'Pacific/Tahiti',
  PG: 'Pacific/Port_Moresby',
  PT: 'Europe/Lisbon',
  RU: 'Europe/Moscow',
  US: 'America/New_York',
}

/** Time zones of the lands that CLDR has none for, or where its list needs a choice. */
export const TIME_ZONES_BY_HAND: Record<LandmarkId, ByHand<string[]>> = {
  XK: from(FACTBOOK, ['Europe/Belgrade']),
  somaliland: from(WIKIPEDIA_SOMALILAND, ['Africa/Mogadishu']),
  'northern-cyprus': from(WIKIPEDIA_NCYPRUS, ['Asia/Famagusta']),
  // China has one official time.
  CN: from(FACTBOOK, ['Asia/Shanghai']),
  // All of Ukraine keeps Kyiv's time by law.
  UA: from(FACTBOOK, ['Europe/Kiev']),
}

const BRITANNICA: Source = {
  name: 'Encyclopædia Britannica, the article about each river and mountain',
  url: 'https://www.britannica.com',
}
const CONTINENT_AREAS = wikipedia('Continent')
const USGS: Source = {
  name: 'United States Geological Survey, Largest Rivers in the United States',
  url: 'https://pubs.usgs.gov/of/1987/ofr87-242/',
}
const GEOSCIENCE_AUSTRALIA: Source = {
  name: 'Geoscience Australia, Longest Rivers',
  url: 'https://www.ga.gov.au/scientific-topics/national-location-information/landforms/longest-rivers',
}
const ANTARCTIC_SURVEY: Source = {
  name: 'British Antarctic Survey, Antarctic factsheet',
  url: 'https://www.bas.ac.uk/about/antarctica/',
}

export const CONTINENTS_BY_HAND: Record<
  ContinentId,
  { [Fact in keyof ContinentFacts]: ByHand<NonNullable<ContinentFacts[Fact]>> }
> = {
  africa: {
    areaKm2: from(CONTINENT_AREAS, 30_365_000),
    population: from(UN_POPULATION, { count: 1_550_000_000, year: 2025 }),
    highest: from(BRITANNICA, { name: 'Kilimanjaro', heightM: 5895, land: 'TZ' }),
    longestRiver: from(BRITANNICA, { name: 'Nile', lengthKm: 6650 }),
  },
  antarctica: {
    areaKm2: from(ANTARCTIC_SURVEY, 14_200_000),
    highest: from(ANTARCTIC_SURVEY, { name: 'Mount Vinson', heightM: 4892 }),
  },
  asia: {
    areaKm2: from(CONTINENT_AREAS, 44_614_000),
    population: from(UN_POPULATION, { count: 4_835_000_000, year: 2025 }),
    highest: from(FACTBOOK, { name: 'Mount Everest', heightM: 8849, land: 'NP' }),
    longestRiver: from(BRITANNICA, { name: 'Yangtze', lengthKm: 6300 }),
  },
  europe: {
    areaKm2: from(CONTINENT_AREAS, 10_000_000),
    population: from(UN_POPULATION, { count: 744_000_000, year: 2025 }),
    highest: from(BRITANNICA, { name: 'Mount Elbrus', heightM: 5642, land: 'RU' }),
    longestRiver: from(BRITANNICA, { name: 'Volga', lengthKm: 3530 }),
  },
  // The population is Northern America, Central America and the Caribbean together.
  'north-america': {
    areaKm2: from(CONTINENT_AREAS, 24_230_000),
    population: from(UN_POPULATION, { count: 617_000_000, year: 2025 }),
    highest: from(BRITANNICA, { name: 'Denali', heightM: 6190, land: 'US' }),
    longestRiver: from(USGS, { name: 'Missouri', lengthKm: 3767 }),
  },
  oceania: {
    areaKm2: from(CONTINENT_AREAS, 8_511_000),
    population: from(UN_POPULATION, { count: 46_600_000, year: 2025 }),
    highest: from(BRITANNICA, { name: 'Puncak Jaya', heightM: 4884, land: 'ID' }),
    longestRiver: from(GEOSCIENCE_AUSTRALIA, { name: 'Murray', lengthKm: 2508 }),
  },
  'south-america': {
    areaKm2: from(CONTINENT_AREAS, 17_814_000),
    population: from(UN_POPULATION, { count: 438_000_000, year: 2025 }),
    highest: from(BRITANNICA, { name: 'Aconcagua', heightM: 6961, land: 'AR' }),
    longestRiver: from(BRITANNICA, { name: 'Amazon', lengthKm: 6400 }),
  },
}
