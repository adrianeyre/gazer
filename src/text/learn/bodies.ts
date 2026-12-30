import type { SolarBody } from '../../astro/orbits.ts'
import type { Article, Source } from './article.ts'

const nasa = (page: string): Source => ({
  name: 'NASA Science',
  url: `https://science.nasa.gov/${page}/`,
})

/** The Sun, the Moon and the planets. Read against NASA's pages on 29 December 2026. */
export const BODY_ARTICLES: Readonly<Record<SolarBody, Article>> = {
  Sun: {
    intro:
      'The Sun is a star, and the only one near enough to look like more than a dot. It is a ball of hot gas, about three quarters hydrogen and a quarter helium by weight, and its gravity holds the whole solar system together.',
    parts: [
      [
        'inside',
        {
          metric:
            'In the core, at about 15 million °C, hydrogen is squeezed into helium. That is nuclear fusion, and it is where all the Sun’s light comes from. The energy takes more than 100,000 years to work its way out.',
          imperial:
            'In the core, at about 27 million °F, hydrogen is squeezed into helium. That is nuclear fusion, and it is where all the Sun’s light comes from. The energy takes more than 100,000 years to work its way out.',
        },
      ],
      [
        'surface',
        {
          metric:
            'There is no solid ground. What looks like a surface is the photosphere, at about 5,500 °C. Dark sunspots are cooler patches, held there by tangled magnetic fields. They come and go in a cycle of about 11 years.',
          imperial:
            'There is no solid ground. What looks like a surface is the photosphere, at about 10,000 °F. Dark sunspots are cooler patches, held there by tangled magnetic fields. They come and go in a cycle of about 11 years.',
        },
      ],
      [
        'air',
        'Its outer atmosphere, the corona, is far hotter than the surface, and nobody is yet sure why. A stream of particles called the solar wind blows out from it. When it reaches the Earth, it can light up the aurora.',
      ],
      [
        'story',
        'It formed about 4.6 billion years ago from a spinning cloud of gas and dust. It is a little less than halfway through its life. In about 5 billion years it will swell into a red giant, and then shrink into a white dwarf.',
      ],
      [
        'missions',
        'Parker Solar Probe flies through the corona, closer than anything before it. Solar Orbiter photographs the poles, and SDO has watched the whole disc since 2010.',
      ],
      [
        'look',
        'Never look straight at the Sun, and never point binoculars or a telescope at it: it can blind you at once. Use certified eclipse glasses, or project its picture onto card through a pinhole.',
      ],
    ],
    kid: [
      'The Sun is a star. It looks big because it’s much nearer than all the others.',
      'It has no ground to stand on. It’s a giant ball of glowing gas.',
      'Its light takes about 8 minutes to get to you.',
      'Never look straight at the Sun. It can hurt your eyes very badly.',
    ],
    sources: [nasa('sun/facts')],
  },
  Moon: {
    intro:
      'The Moon is the only other world that people have walked on, and the fifth largest moon in the solar system. It turns once for each time it goes round us, so we always see the same side.',
    parts: [
      [
        'surface',
        'The dark patches are maria, Latin for “seas”. They are plains of lava that cooled more than a billion years ago. The bright parts are older highlands, covered with craters. With no wind or rain to wear them away, footprints there can last for millions of years.',
      ],
      [
        'inside',
        'It has a small core that is partly melted iron, a thick rocky mantle and a crust. The crust is thicker on the far side, which may be why that side has so few dark plains.',
      ],
      [
        'air',
        {
          metric:
            'There is almost none, only a few loose atoms. So the sky there is black by day, there is no sound, and the ground swings from about 127 °C in sunlight to −173 °C in the dark.',
          imperial:
            'There is almost none, only a few loose atoms. So the sky there is black by day, there is no sound, and the ground swings from about 260 °F in sunlight to −280 °F in the dark.',
        },
      ],
      [
        'story',
        'Most scientists think that something the size of Mars hit the young Earth about 4.5 billion years ago, and that the Moon grew from the pieces. Its pull makes our tides, and steadies the tilt that gives us seasons.',
      ],
      [
        'missions',
        'Twelve people walked there between 1969 and 1972, on six Apollo landings. Robots from China, India and Japan have landed since, and orbiters have found ice in craters near the poles that never see the Sun. NASA’s Artemis programme is taking people back.',
      ],
      [
        'look',
        'Try binoculars when it is half lit. Along the line between day and night the shadows are long, and craters stand out best. A full Moon is bright but looks flat.',
      ],
    ],
    kid: [
      'The Moon goes round the Earth once a month. That’s why its shape seems to change.',
      'The dark patches are old lava. People once thought they were seas.',
      'Twelve people have walked on the Moon. Their footprints are still there!',
      'You would weigh much less there, so you could jump really high.',
    ],
    sources: [nasa('moon/facts'), nasa('moon/formation')],
  },
  Mercury: {
    intro:
      'Mercury is the smallest planet and the nearest to the Sun. It races round in 88 days, faster than any other, but turns so slowly that one sunrise is 176 of our days after the last.',
    parts: [
      [
        'inside',
        'Its iron core takes up about 85% of its width, more than in any other planet. The rock around it is only a thin shell. A giant crash long ago may have knocked the rest away.',
      ],
      [
        'surface',
        {
          metric:
            'It looks much like the Moon: grey-brown, and covered in craters. The largest basin, Caloris, is about 1,550 km wide. Cliffs run for hundreds of kilometres, where the planet shrank and wrinkled as its middle cooled.',
          imperial:
            'It looks much like the Moon: grey-brown, and covered in craters. The largest basin, Caloris, is about 960 miles wide. Cliffs run for hundreds of miles, where the planet shrank and wrinkled as its middle cooled.',
        },
      ],
      [
        'air',
        'There are only a few atoms, blown off the ground by sunlight and tiny space rocks. With nothing to hold in heat, it bakes by day and freezes by night. There may even be ice in polar craters that are always in shadow.',
      ],
      [
        'missions',
        'Mariner 10 flew past in 1974 and 1975. MESSENGER went into orbit from 2011 to 2015 and mapped all of it, and its maps are what you see here. BepiColombo, from Europe and Japan, was sent to follow it.',
      ],
      [
        'look',
        'It never strays far from the Sun, so it is only ever low in the west just after sunset, or low in the east just before sunrise. Wait until the Sun is fully down before you use binoculars.',
      ],
    ],
    kid: [
      'Mercury is the closest planet to the Sun, and the smallest.',
      'It’s covered in craters, just like our Moon.',
      'It has almost no air, so the sky there is always black.',
      'It has no moons.',
    ],
    sources: [nasa('mercury/facts')],
  },
  Venus: {
    intro:
      'Venus is almost the same size as the Earth, but could hardly be less like it. Under thick clouds of acid, it is the hottest planet of all, and it turns backwards.',
    parts: [
      [
        'air',
        'The air is nearly all carbon dioxide. It lets sunlight in and stops heat getting out, which is a runaway greenhouse effect. At the ground, it presses about 90 times as hard as ours: as much as the sea does almost a kilometre down.',
      ],
      [
        'surface',
        'What you see here is the tops of its clouds, as nobody can see through them. Radar has mapped what is below: plains of lava, more volcanoes than on any other planet, and mountains higher than Everest. Some of the volcanoes may still be active.',
      ],
      [
        'inside',
        'It is probably built like the Earth, with an iron core, a rocky mantle and a crust. But it has no magnetic field of its own, perhaps because it turns so slowly.',
      ],
      [
        'missions',
        'The Soviet Union’s Venera 7 was the first craft to send news back from the ground of another planet, in 1970. Later landers sent pictures, but none lasted much more than two hours. Magellan mapped it with radar in the 1990s.',
      ],
      [
        'look',
        'It is the brightest thing in the night sky after the Moon. Look west after sunset or east before sunrise: people call it the evening star or the morning star. A small telescope shows that it has phases, like the Moon.',
      ],
    ],
    kid: [
      'Venus is about as big as the Earth, but nobody could live there.',
      'It’s wrapped in thick yellow clouds, so you can’t see the ground.',
      'It’s the brightest planet in the sky. It looks like a very bright star.',
      'It has no moons.',
    ],
    sources: [nasa('venus/venus-facts')],
  },
  Earth: {
    intro:
      'The Earth is the only place we know of with life, and the only planet with seas of liquid water on its surface. They cover about 71% of it.',
    parts: [
      [
        'inside',
        {
          metric:
            'A solid ball of iron and nickel, at up to 5,400 °C, sits in a layer of liquid metal. The moving metal makes our magnetic field. Around it is about 2,900 km of slowly flowing hot rock, and then a thin crust.',
          imperial:
            'A solid ball of iron and nickel, at up to 9,800 °F, sits in a layer of liquid metal. The moving metal makes our magnetic field. Around it is about 1,800 miles of slowly flowing hot rock, and then a thin crust.',
        },
      ],
      [
        'surface',
        'The crust is broken into plates that move about as fast as your fingernails grow. Where they meet, they push up mountains, and set off earthquakes and volcanoes.',
      ],
      [
        'air',
        'The air is 78% nitrogen and 21% oxygen. It keeps us warm, burns up most space rocks and holds back harmful rays from the Sun. Plants and tiny sea creatures made the oxygen.',
      ],
      [
        'story',
        'It formed about 4.5 billion years ago. Life has been here for at least 3.5 billion of those. Its axis leans by 23.4°, and that lean is what gives us seasons.',
      ],
      [
        'missions',
        'More satellites watch the Earth than any other planet. They measure its weather, ice, forests and seas. Switch on “Satellites” in Gazer to see the ones above you now.',
      ],
    ],
    kid: [
      'This is your planet! It’s the only one we know of with animals and plants.',
      'Most of it is covered by sea. That’s why it looks blue.',
      'It spins once a day. That’s why we have day and night.',
      'It leans over a little, and that gives us summer and winter.',
    ],
    sources: [nasa('earth/facts')],
  },
  Mars: {
    intro:
      'Mars is a cold desert about half as wide as the Earth. Rivers and lakes once shaped it, so it is one of the best places to look for signs of past life.',
    parts: [
      [
        'surface',
        {
          metric:
            'Rusty dust gives it its colour. Olympus Mons, a volcano about 25 km high, is the tallest we know of. The canyon of Valles Marineris is more than 4,000 km long. Both poles have caps of ice.',
          imperial:
            'Rusty dust gives it its colour. Olympus Mons, a volcano about 16 miles high, is the tallest we know of. The canyon of Valles Marineris is more than 2,500 miles long. Both poles have caps of ice.',
        },
      ],
      [
        'air',
        'The air is thin carbon dioxide, with less than a hundredth of the pressure of ours. It still has wind, clouds and dust storms, and a few of the storms grow to cover the whole planet. Sunsets there are blue.',
      ],
      [
        'inside',
        'It has a core of iron, nickel and sulphur, under a rocky mantle and a crust. The InSight lander measured them by listening for marsquakes. Its magnetic field died long ago, and most of its air was then lost to space.',
      ],
      [
        'moons',
        'Phobos and Deimos are small and lumpy, like potatoes. Phobos is creeping nearer, and in about 50 million years it will crash into Mars or break up into a ring.',
      ],
      [
        'missions',
        'Mariner 4 sent the first close pictures in 1965, and Viking 1 landed in 1976. The rovers Curiosity and Perseverance have been driving there since 2012 and 2021. In 2021, Ingenuity became the first aircraft to fly on another planet.',
      ],
      [
        'look',
        'Look for a steady orange “star”. About every 26 months the Earth passes between it and the Sun. For a few weeks it is then at its brightest, and up all night.',
      ],
    ],
    kid: [
      'Mars is called the Red Planet because its dust is rusty.',
      'Long ago it had rivers and lakes. Now it’s a cold, dry desert.',
      'Robots with wheels are driving around on Mars right now.',
      'It has two tiny moons that look like potatoes.',
    ],
    sources: [nasa('mars/facts')],
  },
  Jupiter: {
    intro:
      'Jupiter is the largest planet. It is more than twice as heavy as all the others put together, and made of much the same things as the Sun, but is far too small to shine like one.',
    parts: [
      [
        'air',
        'The stripes are clouds of ammonia, blown east and west by winds that take turns. The Great Red Spot is a storm wider than the Earth. People have watched it for well over a hundred years, and it is slowly shrinking.',
      ],
      [
        'inside',
        'There is no ground. Further down, the hydrogen is squeezed into a liquid, and then into one that carries electricity like a metal. That makes the strongest magnetic field of any planet. The Juno mission found that its core is large and blurred.',
      ],
      [
        'moons',
        'It has 115 moons that have been confirmed. Galileo saw the four largest in 1610: Io has the most active volcanoes anywhere, Europa may hide a sea under its ice, Ganymede is larger than Mercury, and Callisto is covered in craters.',
      ],
      [
        'rings',
        'It has rings too, but they are thin dust, and nobody knew until Voyager 1 flew past in 1979.',
      ],
      [
        'missions',
        'Pioneer 10 was first to fly past, in 1973. Galileo orbited it from 1995 to 2003, and Juno has since 2016. Europa Clipper and Europe’s JUICE are on their way to its icy moons.',
      ],
      [
        'look',
        'It is brighter than any star. Steady binoculars show up to four dots in a line beside it. Those are its largest moons, and they move from night to night.',
      ],
    ],
    kid: [
      'Jupiter is the biggest planet of all.',
      'Its stripes are clouds, blown along by very strong winds.',
      'It has more than 100 moons. One of them has volcanoes!',
      'You couldn’t stand on it, because it has no ground.',
    ],
    sources: [nasa('jupiter/jupiter-facts')],
  },
  Saturn: {
    intro:
      'Saturn is the planet with the great rings. It is nine times as wide as the Earth, but so light for its size that it would float, if there were a bath large enough.',
    parts: [
      [
        'rings',
        {
          metric:
            'The rings reach up to 282,000 km from the planet, but the main ones are typically only about 10 metres thick. They are pieces of ice and rock, from dust to lumps the size of a house. The dark gap is the Cassini Division, 4,700 km wide.',
          imperial:
            'The rings reach up to 175,000 miles from the planet, but the main ones are typically only about 30 feet thick. They are pieces of ice and rock, from dust to lumps the size of a house. The dark gap is the Cassini Division, 2,920 miles wide.',
        },
      ],
      [
        'air',
        'It is mostly hydrogen and helium, with pale yellow haze over its stripes. A jet stream at the north pole has six sides, like a honeycomb cell, and each is longer than the Earth is wide.',
      ],
      [
        'inside',
        'Under the clouds, the hydrogen turns to a liquid, and deeper still it acts like a metal. At the centre is a dense core of metal and rock. There is nowhere to land.',
      ],
      [
        'moons',
        'It has 274 confirmed moons, more than any other planet. Titan is larger than Mercury, with thick air and lakes of liquid methane. Enceladus sprays water from a hidden sea out into space.',
      ],
      [
        'missions',
        'Pioneer 11 and both Voyagers flew past between 1979 and 1981. Cassini orbited from 2004 to 2017, and dropped the Huygens probe onto Titan. A drone called Dragonfly is being built to fly there.',
      ],
      [
        'look',
        'It looks like a steady, pale yellow star. A small telescope, at about 25 times, is enough to show the rings. They tilt towards us and away again over about 29 years, and now and then seem to vanish when we see them edge on.',
      ],
    ],
    kid: [
      'Saturn’s rings are huge, but very thin.',
      'It’s so light that it would float in water, if you had a big enough bath!',
      'Its biggest moon, Titan, has lakes, but they’re not made of water.',
      'You can see its rings with a small telescope.',
    ],
    sources: [nasa('saturn/facts')],
  },
  Uranus: {
    intro:
      'Uranus is an ice giant, four times as wide as the Earth. It lies on its side, perhaps because something the size of the Earth hit it long ago.',
    parts: [
      [
        'air',
        'It is hydrogen and helium with a little methane. Methane soaks up red light, and that leaves its pale blue-green colour. The clouds hold hydrogen sulphide, which smells of bad eggs.',
      ],
      [
        'inside',
        'Most of its weight is a hot, thick fluid of water, methane and ammonia, over a small rocky core. Scientists call these “ices”, although they are nothing like frozen there.',
      ],
      [
        'surface',
        'There is no ground. Because it lies on its side, each pole has about 21 years of sunlight and then 21 years of dark. In 1986, when Voyager 2 went by, it looked almost blank. Since then, telescopes have seen storms.',
      ],
      [
        'moons',
        'It has 28 known moons, named after characters from Shakespeare and Alexander Pope, such as Titania, Oberon and Puck. Miranda has cliffs that may be the highest in the solar system.',
      ],
      ['rings', 'It has 13 known rings. Most are narrow and as dark as charcoal.'],
      [
        'missions',
        'Only Voyager 2 has ever been there, in January 1986. William Herschel found the planet in 1781, with a telescope he made himself. It was the first one discovered in recorded history.',
      ],
      [
        'look',
        'It is just bright enough to see without a telescope from a very dark place, if you know exactly where to look. Binoculars show a tiny blue-green dot.',
      ],
    ],
    kid: [
      'Uranus is a cold, blue-green planet, far from the Sun.',
      'It lies on its side. Maybe something big knocked it over!',
      'Its clouds smell of rotten eggs.',
      'Only one spacecraft has ever been there.',
    ],
    sources: [nasa('uranus/facts')],
  },
  Neptune: {
    intro:
      'Neptune is the farthest planet, 30 times as far from the Sun as we are. Midday there is about as dim as twilight here. Since people found it in 1846, it has been round the Sun only once.',
    parts: [
      [
        'air',
        'It is hydrogen, helium and a little methane, which makes it blue. Its winds are the fastest of any planet, at more than the speed of sound here. Dark storms as large as the Earth come and go.',
      ],
      [
        'inside',
        'Like Uranus, it is mostly a hot, thick fluid of water, methane and ammonia around a small core of rock. It gives off more than twice the heat that it gets from the Sun, and that may drive its weather.',
      ],
      [
        'moons',
        'It has 16 known moons. The largest, Triton, goes round backwards, so Neptune probably captured it. It is one of the coldest places we have seen, and yet it has geysers.',
      ],
      [
        'rings',
        'It has at least five rings. In the outermost one the dust is bunched into bright arcs, and scientists are still working out why.',
      ],
      [
        'missions',
        'Voyager 2 is the only visitor so far, in August 1989. Before anyone saw the planet, Urbain Le Verrier and John Couch Adams each worked out where it had to be, from its pull on Uranus.',
      ],
      [
        'look',
        'It is the only planet that nobody can see without help. Good binoculars show it as a faint dot, if you use Gazer to find the right stars.',
      ],
    ],
    kid: [
      'Neptune is the farthest planet from the Sun.',
      'It’s so far away that its year lasts 165 of ours.',
      'It’s blue, and very, very windy.',
      'You can’t see it with just your eyes. You need binoculars.',
    ],
    sources: [nasa('neptune/neptune-facts')],
  },
}
