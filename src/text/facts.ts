import type { SolarBody } from '../astro/orbits.ts'
import type { Units } from '../store/settings-store.ts'

/** Words that are the same in any units, or a version for each. */
type Words = string | Readonly<Record<Units, string>>

export interface ObjectFact {
  standard: Words
  /** For Kid mode: shorter, and with no words a seven-year-old would have to ask about. */
  kid: Words
  /** Where it was checked, on 29 December 2026. */
  source: string
}

const NASA = 'https://science.nasa.gov'
const ISS_SOURCE =
  'https://www.nasa.gov/international-space-station/space-station-facts-and-figures/'

/** Three facts about everything that can be flown to, but for the Earth. The first is the best. */
export const FACTS: Readonly<
  Record<Exclude<SolarBody, 'Earth'> | 'ISS', readonly [ObjectFact, ObjectFact, ObjectFact]>
> = {
  Sun: [
    {
      standard: 'About 1.3 million Earths would fit inside the Sun.',
      kid: 'More than a million Earths would fit inside the Sun!',
      source: `${NASA}/sun/facts/`,
    },
    {
      standard: 'The Sun holds 99.8% of all the mass in the solar system.',
      kid: 'The Sun is heavier than all the planets put together, by a lot.',
      source: `${NASA}/sun/facts/`,
    },
    {
      standard: {
        metric:
          'Its core is about 15 million °C, hot enough to keep nuclear fusion going. That is where its light comes from.',
        imperial:
          'Its core is about 27 million °F, hot enough to keep nuclear fusion going. That is where its light comes from.',
      },
      kid: {
        metric: 'The middle of the Sun is about 15 million °C. That’s what makes it shine.',
        imperial: 'The middle of the Sun is about 27 million °F. That’s what makes it shine.',
      },
      source: `${NASA}/sun/facts/`,
    },
  ],
  Moon: [
    {
      standard: 'The same side of the Moon always faces the Earth.',
      kid: 'We only ever see one side of the Moon. The other side always faces away.',
      source: `${NASA}/moon/facts/`,
    },
    {
      standard:
        'The Moon probably formed about 4.5 billion years ago, when something about the size of Mars hit the young Earth.',
      kid: 'The Moon was probably made when something as big as Mars crashed into the Earth, long ago.',
      source: `${NASA}/moon/formation/`,
    },
    {
      standard:
        'The Moon’s air is far too thin to protect it from space rocks, which is why it is covered in craters.',
      kid: 'The Moon’s round dents are called craters. Space rocks made them by crashing into it.',
      source: `${NASA}/moon/facts/`,
    },
  ],
  Mercury: [
    {
      standard: 'Mercury is the fastest planet, and goes round the Sun in only 88 Earth days.',
      kid: 'Mercury is the fastest planet. Its year is only 88 days long!',
      source: `${NASA}/mercury/facts/`,
    },
    {
      standard: {
        metric:
          'It can be 430 °C by day and −180 °C at night, because it has almost no air to hold the heat.',
        imperial:
          'It can be 800 °F by day and −290 °F at night, because it has almost no air to hold the heat.',
      },
      kid: 'Mercury’s days are hotter than an oven, and its nights are colder than any freezer.',
      source: `${NASA}/mercury/facts/`,
    },
    {
      standard: 'Mercury is the smallest planet, and only slightly larger than the Moon.',
      kid: 'Mercury is the smallest planet. It’s only a bit bigger than our Moon.',
      source: `${NASA}/mercury/facts/`,
    },
  ],
  Venus: [
    {
      standard: {
        metric:
          'Venus is the hottest planet. Its surface is about 467 °C, which is hot enough to melt lead.',
        imperial:
          'Venus is the hottest planet. Its surface is about 872 °F, which is hot enough to melt lead.',
      },
      kid: 'Venus is the hottest planet. Some metals would melt there!',
      source: `${NASA}/venus/venus-facts/`,
    },
    {
      standard:
        'A day on Venus is longer than its year: it turns once in 243 Earth days, and goes round the Sun in 225.',
      kid: 'On Venus, one day is longer than a whole year.',
      source: `${NASA}/venus/venus-facts/`,
    },
    {
      standard:
        'Venus turns the opposite way to the Earth, so there the Sun rises in the west and sets in the east.',
      kid: 'Venus spins backwards.',
      source: `${NASA}/venus/venus-facts/`,
    },
  ],
  Mars: [
    {
      standard: 'Mars is home to Olympus Mons, the largest volcano in the solar system.',
      kid: 'Mars has the biggest volcano of any planet. It’s called Olympus Mons.',
      source: `${NASA}/mars/facts/`,
    },
    {
      standard: 'Mars is red because the iron in its rocks and dust is rusting.',
      kid: 'Mars is red because it’s rusty, like an old bike.',
      source: `${NASA}/mars/facts/`,
    },
    {
      standard: 'Mars turns once every 24.6 hours, nearly the same as the Earth.',
      kid: 'A day on Mars is only a little longer than a day here.',
      source: `${NASA}/mars/facts/`,
    },
  ],
  Jupiter: [
    {
      standard:
        'Jupiter’s Great Red Spot is a storm bigger than the Earth, and it has raged for hundreds of years.',
      kid: 'Jupiter’s red spot is a giant storm. It’s bigger than the whole Earth!',
      source: `${NASA}/jupiter/jupiter-facts/`,
    },
    {
      standard: 'Jupiter is so large that if it were hollow, 1,000 Earths would fit inside.',
      kid: 'Jupiter is the biggest planet. 1,000 Earths would fit inside it.',
      source: `${NASA}/jupiter/jupiter-facts/`,
    },
    {
      standard: 'Jupiter has the shortest day of any planet, at about 10 hours.',
      kid: 'Jupiter spins so fast that its day lasts only 10 hours.',
      source: `${NASA}/jupiter/jupiter-facts/`,
    },
  ],
  Saturn: [
    {
      standard:
        'Saturn’s rings are billions of pieces of ice and rock. Most are small, and a few are as large as a house or a mountain.',
      kid: 'Saturn’s rings are made of pieces of ice and rock. Some are as big as a house!',
      source: `${NASA}/saturn/facts/`,
    },
    {
      standard: 'Saturn has at least 274 known moons, which is more than any other planet.',
      kid: 'Saturn has more moons than any other planet: at least 274.',
      source: `${NASA}/saturn/facts/`,
    },
    {
      standard: 'A day on Saturn is only 10.7 hours, but its year is about 29.4 Earth years.',
      kid: 'Saturn’s day is short, but its year lasts more than 29 of ours.',
      source: `${NASA}/saturn/facts/`,
    },
  ],
  Uranus: [
    {
      standard:
        'Uranus is tilted by almost 98 degrees, so it goes round the Sun on its side, like a rolling ball.',
      kid: 'Uranus is tipped over. It rolls round the Sun like a ball.',
      source: `${NASA}/uranus/facts/`,
    },
    {
      standard: 'Uranus takes about 84 Earth years to go round the Sun once.',
      kid: 'One year on Uranus lasts 84 of our years.',
      source: `${NASA}/uranus/facts/`,
    },
    {
      standard: 'Uranus has rings too: 13 that we know of, all much fainter than Saturn’s.',
      kid: 'Uranus has rings too, but they’re very hard to see.',
      source: `${NASA}/uranus/facts/`,
    },
  ],
  Neptune: [
    {
      standard: {
        metric: 'Neptune is the windiest planet, with winds of more than 2,000 km/h.',
        imperial: 'Neptune is the windiest planet, with winds of more than 1,200 mph.',
      },
      kid: 'Neptune is the windiest planet. Its winds are faster than a jet plane!',
      source: `${NASA}/neptune/neptune-facts/`,
    },
    {
      standard:
        'Neptune was the first planet found by mathematics: people worked out where it had to be, and then looked.',
      kid: 'People used maths to work out where Neptune was before anyone saw it.',
      source: `${NASA}/neptune/neptune-facts/`,
    },
    {
      standard: 'Neptune is more than 30 times as far from the Sun as the Earth is.',
      kid: 'Neptune is the planet farthest from the Sun, so it’s dark and very cold.',
      source: `${NASA}/neptune/neptune-facts/`,
    },
  ],
  ISS: [
    {
      standard:
        'The ISS goes round the Earth about every 90 minutes, so its crew sees 16 sunrises and 16 sunsets a day.',
      kid: 'People on the ISS see the Sun come up 16 times every day!',
      source: ISS_SOURCE,
    },
    {
      standard: 'People have lived on the ISS without a break since November 2000.',
      kid: 'There have been people living on the ISS every day since the year 2000.',
      source: ISS_SOURCE,
    },
    {
      standard: {
        metric: 'It is 109 metres from end to end, about as long as an American football field.',
        imperial: 'It is 356 feet from end to end, about as long as an American football field.',
      },
      kid: 'The ISS is as long as a football pitch.',
      source: ISS_SOURCE,
    },
  ],
}
