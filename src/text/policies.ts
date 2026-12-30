/**
 * What the footer opens: the privacy policy, the terms, the cookie policy and the accessibility
 * statement. They must stay true. `policies.test.ts` compares the cookie policy with the code. Change
 * the date of a policy with its words.
 */

import { GOOGLE_PRIVACY, YOUTUBE_PLAYER, YOUTUBE_TERMS } from '../data/cameras/addresses.ts'

/** A point of a list. Its name, if it has one, stands out. */
export interface Point {
  name?: string
  /** A name in the code, which must be shown exactly. */
  isCode?: boolean
  what: string
}

export interface PolicySection {
  title: string
  paragraphs?: readonly string[]
  points?: readonly Point[]
  link?: { words: string; url: string }
}

export interface Policy {
  title: string
  updated: string
  sections: readonly PolicySection[]
}

export type PolicyName = 'privacy' | 'terms' | 'cookies' | 'accessibility'

/** What this version of the site can do. */
interface Can {
  hasPlanes: boolean
  hasRoutes: boolean
}

export const REPOSITORY_URL = 'https://github.com/adrianeyre/gazer'
const ISSUES_URL = `${REPOSITORY_URL}/issues`
const UPDATED = 'Last updated: 30 December 2026'
const ASK = { words: 'Ask on GitHub', url: ISSUES_URL }

/** Everything the site keeps on the device, by the name it has there. */
export const KEPT = {
  localStorage: {
    'gazer:appearance': 'The mode, the theme and whether the red night theme is on.',
    'gazer:settings': 'Your units, labels, Kid mode, reduced motion and performance mode.',
    'gazer:windows': 'Where you moved each window to, and what size you made it.',
    'gazer:place': 'The place you look from.',
    'gazer:layers': 'What is switched on and off in “Menu”.',
    'gazer:full-catalogue': 'Whether you asked for every satellite.',
    'gazer:spotted': 'Your Spotted Log and Badges.',
    'gazer:quiz': 'Your best scores in the quiz.',
    'gazer:tour': 'That you have seen the tour.',
    'gazer:compass-correction': 'How far you corrected your phone’s compass.',
    'gazer:performance-suggested': 'That Gazer has suggested performance mode once.',
    'gazer:planes-notice': 'That you have read where planes come from.',
  },
  indexedDb: {
    gazer:
      'The last orbits of the satellites, so that they work offline, and when each source was last asked, so that Gazer keeps to its limits.',
  },
  caches: {
    'gazer-assets': 'The maps, pictures and models you have opened, so that they load only once.',
    'workbox-precache': 'The site itself, so that it opens offline.',
  },
} as const

const list = (kept: Readonly<Record<string, string>>): Point[] =>
  Object.entries(kept).map(([name, what]) => ({ name, isCode: true, what }))

export const makePolicies = ({ hasPlanes, hasRoutes }: Can): Record<PolicyName, Policy> => ({
  privacy: {
    title: 'Privacy Policy',
    updated: UPDATED,
    sections: [
      {
        title: 'In short',
        paragraphs: [
          'Gazer has no accounts, adverts, cookies or visitor statistics of its own, and no server. What you do here stays on your device.',
          'The one exception is the video from the ISS, which plays on YouTube. YouTube is sent nothing until you press play.',
        ],
      },
      {
        title: 'Where you are',
        paragraphs: [
          `Your exact location never leaves your device, and neither does the place you choose. ${hasPlanes ? 'To find planes, Gazer sends only a Grid Square' : 'If this version showed planes, it would send only a Grid Square to find them'}: the middle of a square about 25 km wide that you are somewhere inside.`,
          'Your browser asks before it shares your location with Gazer, and you can choose a place by hand instead.',
        ],
      },
      {
        title: 'Who else is involved',
        paragraphs: [
          'Your browser gets things straight from other sites, and each one it asks can see your IP address, as any site you visit can. An address often shows roughly where you are.',
        ],
        points: [
          {
            name: 'GitHub',
            what: 'holds this site and sends it to you. It may keep a record of the addresses that ask for it.',
          },
          {
            name: 'AvioADSB',
            what: hasPlanes
              ? 'gives planes. It is sent your Grid Square, so it could link that to your IP address.'
              : 'would give planes, and be sent your Grid Square. This version doesn’t show planes, so it is sent nothing.',
          },
          {
            name: 'CelesTrak',
            what: 'gives the orbits of satellites. It is sent nothing about you.',
          },
          {
            name: 'adsbdb',
            what: hasRoutes
              ? 'gives the airline and usual route of a plane you pick out. It is sent the plane’s callsign.'
              : 'would give the airline and usual route of a plane, and be sent its callsign. This version doesn’t show those, so it is sent nothing.',
          },
          {
            name: 'NOAA',
            what: 'gives the pictures from the GOES weather satellites, once you open one. It is sent nothing about you.',
          },
          {
            name: 'YouTube',
            what: 'plays NASA’s video from the ISS, once you press play. The next part says what it can see.',
          },
        ],
      },
      {
        title: 'Video from YouTube',
        paragraphs: [
          'Gazer uses YouTube’s player, a service of Google, to show NASA’s video from the ISS. Nothing is asked of YouTube until you press play, and you have to press it every time.',
          'From then on, YouTube and Google can see your IP address, your browser, what you play and that you are on Gazer. They are not told where you are, what time you chose or what you picked out. They store data on your device, which the Cookie Policy describes, and they and others may show adverts and collect information from you.',
          'Gazer never sees any of that. Google’s Privacy Policy says what Google does with it. Closing the camera removes the player.',
        ],
        link: { words: 'Google’s Privacy Policy', url: GOOGLE_PRIVACY },
      },
      {
        title: 'What stays on your device',
        paragraphs: [
          'Your browser keeps your place, settings, window positions, Spotted Log, best scores in the quiz and downloads on this device. The Cookie Policy lists each one. Clearing the browser’s data for this site removes them all.',
        ],
      },
      {
        title: 'Links you share',
        paragraphs: [
          'A link from “Share this view” says which view, time and object to show. It never says where you are, although a link to a plane shows that it was near you.',
        ],
      },
      {
        title: 'Your rights',
        paragraphs: [
          'Gazer’s maker holds nothing about you, so there is nothing to ask for, correct or delete. What others keep is set out in their own privacy policies.',
        ],
        link: ASK,
      },
    ],
  },
  terms: {
    title: 'Terms and Conditions',
    updated: UPDATED,
    sections: [
      {
        title: 'Using Gazer',
        paragraphs: [
          'Gazer is free for anyone to use, and needs no account. By using it, you agree to these terms.',
        ],
      },
      {
        title: 'Not for navigation',
        paragraphs: [
          'Don’t use Gazer for navigation, flight planning or anything where safety matters. Flight data comes from volunteers, and may be late, wrong or missing.',
        ],
      },
      {
        title: 'Not for forecasts',
        paragraphs: [
          'The pictures from weather satellites are minutes old, or older. Don’t use them to forecast the weather, or to decide whether something is safe.',
        ],
      },
      {
        title: 'Video from YouTube',
        paragraphs: [
          'NASA’s video from the ISS plays in YouTube’s player. By playing it, you agree to be bound by YouTube’s Terms of Service.',
        ],
        link: { words: 'YouTube’s Terms of Service', url: YOUTUBE_TERMS },
      },
      {
        title: 'Look up safely',
        points: [
          {
            what: 'Never look at the Sun without proper protection, and never through binoculars or a telescope. Gazer shows where the Sun is, so check before you point anything at the sky.',
          },
          { what: 'Watch where you walk, and stay away from roads and edges in the dark.' },
        ],
      },
      {
        title: 'How right it is',
        paragraphs: [
          'Positions are worked out, not watched. They can be wrong, and so can a phone’s compass. The facts are checked against the sources they link to, but can go out of date.',
        ],
      },
      {
        title: 'Other people’s work',
        paragraphs: [
          'The code is open, under the MIT licence. Data, pictures and models belong to others and have terms of their own, which “Credits and licences” in the settings lists. Sites that Gazer links to are not part of it.',
        ],
      },
      {
        title: 'No warranty',
        paragraphs: [
          'Gazer is provided as it is, without warranty of any kind. It may change, stop or lose a source of data at any time. Its maker is not liable for any loss from using it, as far as the law allows.',
          'Nothing here takes away rights that the law gives you.',
        ],
      },
      {
        title: 'Changes',
        paragraphs: [
          'These terms may change with new versions of Gazer. The date above says when they last did.',
        ],
        link: ASK,
      },
    ],
  },
  cookies: {
    title: 'Cookie Policy',
    updated: UPDATED,
    sections: [
      {
        title: 'No cookies from Gazer',
        paragraphs: [
          'Gazer sets no cookies. It keeps a few things in your browser’s own storage, on this device. All of them are for features you use, none is for adverts or tracking, and none is ever sent anywhere.',
        ],
      },
      {
        title: 'Your choices, in local storage',
        points: list(KEPT.localStorage),
      },
      {
        title: 'Downloads',
        points: [...list(KEPT.indexedDb), ...list(KEPT.caches)],
      },
      {
        title: 'What YouTube stores',
        paragraphs: [
          `NASA’s video from the ISS plays on YouTube, at ${new URL(YOUTUBE_PLAYER).hostname}. That address stores less than the usual one, but not nothing. Once you press play, YouTube stores data on this device, such as an identifier and your choices for its player. Gazer cannot read or remove it.`,
          'Nothing is stored for YouTube until you press play. To avoid it, don’t play the video. To remove it, clear the data for youtube-nocookie.com in your browser’s settings. Some browsers list it under this site instead, so clear that too.',
        ],
        link: { words: 'Google’s Privacy Policy', url: GOOGLE_PRIVACY },
      },
      {
        title: 'How long they last',
        paragraphs: [
          'What Gazer keeps stays until you remove it, or until your browser does to save space. To remove it, clear the data for this site in your browser’s settings. Gazer then starts as it did the first time.',
          '“Reset all settings” and “Put them all back” in the settings, “Forget this place” where you choose a place, and “Clear best scores” in the quiz, remove those parts alone.',
        ],
      },
    ],
  },
  accessibility: {
    title: 'Accessibility',
    updated: 'Last reviewed: 29 December 2026',
    sections: [
      {
        title: 'What we aim for',
        paragraphs: [
          'Gazer is built to meet the Web Content Accessibility Guidelines (WCAG) 2.2 at level AA. It has been checked by machine and by eye. Nobody has tested it with a screen reader yet, so there may be problems we don’t know of.',
        ],
      },
      {
        title: 'What it does',
        points: [
          {
            name: 'Keyboard.',
            what: 'Everything but pointing a phone works with a keyboard alone. The arrow keys look around, plus and minus zoom, and Enter picks out what is in the middle. “Move and resize” on a window does with buttons and arrow keys what dragging does.',
          },
          {
            name: 'Screen readers.',
            what: '“What’s overhead” in “Menu” lists the whole sky as text. Every control has a name, and each dialog starts at its title.',
          },
          {
            name: 'Colour.',
            what: 'Six themes, each light and dark, have a contrast of at least 4.5 to 1 for text. Nothing is shown by colour alone.',
          },
          {
            name: 'Motion.',
            what: 'Views fade instead of flying if your device asks for less motion, or if you choose that in the settings.',
          },
          {
            name: 'Size.',
            what: 'Text can be twice as large without losing anything. Kid mode has bigger buttons and simpler words.',
          },
        ],
      },
      {
        title: 'What is not good enough yet',
        points: [
          {
            what: 'A screen reader cannot read the 3D view itself. The list in “Menu” has the same things.',
          },
          {
            what: 'The red night theme looks dim to people who see little red. It is off unless you turn it on.',
          },
          {
            what: 'The 3D view needs WebGL 2. Without it, the list, the search and the cards still work.',
          },
        ],
      },
      {
        title: 'Video that is not ours',
        paragraphs: [
          'NASA’s video from the ISS plays in YouTube’s own player. Gazer can’t change how that works. While you are inside it, Escape doesn’t close the camera, so press Tab until you leave it. The video may have no captions or description, but the words beside it say what it usually shows.',
        ],
      },
      {
        title: 'Tell us',
        paragraphs: [
          'If something is hard to use, please say what you were trying to do, and with which browser and assistive technology.',
        ],
        link: { words: 'Open an issue on GitHub', url: ISSUES_URL },
      },
    ],
  },
})
