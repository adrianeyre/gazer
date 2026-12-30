import type { LandmarkId } from '../data/landmarks/landmarks.ts'

/** What to say about a land whose status is disputed. */
interface Dispute {
  standard: string
  kid: string
}

/**
 * Who governs each disputed Territory and who claims it, in neutral words (ADR-0009). They say what
 * each side does and claims, and never who is right. Its card says first that its status is disputed.
 */
export const DISPUTED: Readonly<Record<LandmarkId, Dispute>> = {
  EH: {
    standard:
      'Morocco governs most of it and claims all of it. The Polisario Front, which wants it to be independent, holds the rest. The United Nations still lists it as a land that does not yet govern itself.',
    kid: 'Morocco says it is part of Morocco. Some of its people want it to be a country of its own.',
  },
  FK: {
    standard:
      'The United Kingdom governs it. Argentina claims it too, and calls it the Islas Malvinas.',
    kid: 'The United Kingdom looks after it. Argentina says it belongs to Argentina.',
  },
  GS: {
    standard: 'The United Kingdom governs it. Argentina claims it too.',
    kid: 'The United Kingdom looks after it. Argentina says it belongs to Argentina.',
  },
  IO: {
    standard:
      'The United Kingdom governs it. Mauritius claims it, and calls it the Chagos Archipelago. In 2025 the two signed a treaty to hand it to Mauritius, which had not come into force by December 2026.',
    kid: 'The United Kingdom looks after it. Mauritius says it belongs to Mauritius.',
  },
  TW: {
    standard:
      'It has its own government, which calls it the Republic of China. The People’s Republic of China claims it as a part of China. It is not a member of the United Nations.',
    kid: 'It has its own government. China says it is part of China.',
  },
  XK: {
    standard:
      'It declared independence from Serbia in 2008 and governs itself. Serbia claims it. Many Countries recognise it as independent, and many do not.',
    kid: 'It says it is a country of its own. Serbia says it is part of Serbia.',
  },
  YT: {
    standard:
      'France governs it as one of its departments, after its people voted to stay with France. The Comoros claims it as one of its islands.',
    kid: 'France looks after it. The Comoros says it belongs with its other islands.',
  },
  'northern-cyprus': {
    standard:
      'It declared independence in 1983 and governs itself. Only Türkiye recognises it. Cyprus claims the whole island, and the United Nations treats it as part of Cyprus.',
    kid: 'It says it is a country of its own. Cyprus says it is part of Cyprus.',
  },
  somaliland: {
    standard:
      'It declared independence in 1991 and governs itself. Somalia claims it, and very few Countries recognise it as independent.',
    kid: 'It says it is a country of its own. Somalia says it is part of Somalia.',
  },
}
