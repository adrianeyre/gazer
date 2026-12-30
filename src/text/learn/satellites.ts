import type { SatelliteKind } from '../../data/satellites/satellite-kind.ts'
import type { Article, Source } from './article.ts'

const source = (name: string, url: string): Source => ({ name, url })
const NASA_ISS = source('NASA: Space Station', 'https://www.nasa.gov/international-space-station/')
const NOAA = source('NOAA satellites', 'https://www.nesdis.noaa.gov/our-satellites')
const GPS = source('GPS.gov', 'https://www.gps.gov/')
const COPERNICUS = source('Copernicus Sentinels', 'https://sentinels.copernicus.eu/')
const ESA_DEBRIS = source('ESA: Space debris', 'https://www.esa.int/Space_Safety/Space_Debris')
const nasaScience = (mission: string) =>
  source('NASA Science', `https://science.nasa.gov/mission/${mission}/`)

interface Family {
  /** Matches CelesTrak's names. */
  names: RegExp
  article: Article
}

/**
 * What is known about each family of satellites. The first that matches is used, so the narrow ones
 * come before the wide ones.
 */
const FAMILIES: readonly Family[] = [
  {
    names: / DEB\b/,
    article: {
      intro:
        'This is a piece of space debris: something that broke off a satellite or a rocket. It does nothing now but go round.',
      parts: [
        [
          'story',
          'Radars on the ground follow tens of thousands of pieces larger than a fist, so that working satellites can steer around them. Even a small one is dangerous, as it can hit at more than 10 times the speed of a bullet.',
        ],
        [
          'history',
          {
            metric:
              'The lowest pieces fall within a few years and burn up. Higher than about 1,000 km, they can stay for centuries. That is why new satellites are meant to bring themselves down.',
            imperial:
              'The lowest pieces fall within a few years and burn up. Higher than about 600 miles, they can stay for centuries. That is why new satellites are meant to bring themselves down.',
          },
        ],
      ],
      kid: [
        'This is a bit of space junk. It broke off something bigger.',
        'People on the ground watch it, so that nothing bumps into it.',
      ],
      sources: [ESA_DEBRIS],
    },
  },
  {
    names: / R\/B\b|^(SL|CZ)-\d/,
    article: {
      intro:
        'This is the empty upper stage of a rocket. It gave a satellite its last push into orbit, and was left behind.',
      parts: [
        [
          'look',
          'Rocket stages are large, and many are painted white, so they are among the brightest things that pass over. They often tumble, and then they seem to flash slowly.',
        ],
        [
          'history',
          'Many have been up there since the 1970s and 1980s. New rockets keep a little fuel back, to steer themselves down over an empty sea.',
        ],
      ],
      kid: [
        'This is part of an old rocket. Its job is done.',
        'It may be spinning, so watch for it getting brighter and dimmer.',
      ],
      sources: [ESA_DEBRIS],
    },
  },
  {
    names: /^ISS\b/,
    article: {
      intro:
        'The International Space Station is a laboratory in orbit, and the largest thing that people have built in space. The space agencies of the United States, Russia, Europe, Japan and Canada run it together.',
      parts: [
        [
          'work',
          'About seven people live there at a time, usually for six months. They do experiments that need weightlessness: how flames, crystals, plants and human bodies behave without it. Those teach us how to live in space for longer.',
        ],
        [
          'design',
          {
            metric:
              'It weighs about 420 tonnes. The gold wings are solar panels, each about 35 metres long. The white ones are radiators, which get rid of heat. Down the middle are the modules where people live, with about as much room as a six-bedroom house.',
            imperial:
              'It weighs nearly a million pounds. The gold wings are solar panels, each about 112 feet long. The white ones are radiators, which get rid of heat. Down the middle are the modules where people live, with about as much room as a six-bedroom house.',
          },
        ],
        [
          'history',
          'The first module, Zarya, went up in November 1998, and more than 40 flights carried the rest. People have lived there since 2 November 2000. The plan is to bring it down over the Pacific in the early 2030s.',
        ],
        [
          'look',
          'It can be brighter than any star. Look for a steady white light that crosses the sky in up to six minutes, with no flashing and no sound. “Passes” tells you when.',
        ],
      ],
      kid: [
        'People live and work here, high above the Earth.',
        'They float all the time, even when they sleep!',
        'The big gold wings turn sunlight into electricity.',
        'It’s easy to see. Look for a bright light that moves and doesn’t flash.',
      ],
      sources: [NASA_ISS],
    },
  },
  {
    names: /^(TIANGONG|CSS|TIANHE)\b/i,
    article: {
      intro:
        'Tiangong, “Heavenly Palace”, is China’s space station. Three people live there at a time, for about six months.',
      parts: [
        [
          'design',
          'It has three main modules in the shape of a T. Tianhe is where the crew lives, and Wentian and Mengtian are laboratories, with long solar panels at their ends. It is about a fifth as heavy as the ISS.',
        ],
        [
          'work',
          'The crew does experiments in biology, physics and medicine, and goes outside with the help of a robot arm. A space telescope, Xuntian, is planned to fly near it and dock for repairs.',
        ],
        [
          'history',
          'Tianhe went up in April 2021, and its first crew followed that June. The other two modules were added in 2022.',
        ],
        ['look', 'It is often as bright as the brightest stars, and crosses the sky in minutes.'],
      ],
      kid: [
        'This is China’s space station. Three people live here.',
        'Its name means “Heavenly Palace”.',
        'It looks like a bright star that moves across the sky.',
      ],
      sources: [source('China Manned Space', 'https://en.cmse.gov.cn/')],
    },
  },
  {
    names: /^(HST|HUBBLE)\b/,
    article: {
      intro:
        'The Hubble Space Telescope has photographed the universe from above the air since 1990. The air blurs what telescopes on the ground see, and hides some kinds of light altogether.',
      parts: [
        [
          'design',
          {
            metric:
              'It is about as large as a bus: 13 metres long. Its main mirror is 2.4 metres wide. The two wings are solar panels, and the silver wrapping keeps its temperature steady.',
            imperial:
              'It is about as large as a bus: 43 feet long. Its main mirror is nearly 8 feet wide. The two wings are solar panels, and the silver wrapping keeps its temperature steady.',
          },
        ],
        [
          'work',
          'It helped to show that the universe is about 13.8 billion years old, and that it is growing faster and faster. It has seen galaxies as they were more than 13 billion years ago.',
        ],
        [
          'history',
          'Its mirror turned out to be very slightly the wrong shape. In 1993, astronauts fitted what amounts to a pair of glasses. They went back four more times, the last in 2009.',
        ],
      ],
      kid: [
        'This is a telescope in space. It takes pictures of stars and galaxies.',
        'It’s as big as a bus.',
        'Astronauts once flew up to fix its eyesight!',
      ],
      sources: [nasaScience('hubble')],
    },
  },
  {
    names: /^STARLINK\b/,
    article: {
      intro:
        'Starlink is SpaceX’s network of satellites for getting online from almost anywhere. There are thousands of them, more than all other working satellites put together.',
      parts: [
        [
          'work',
          'A dish on the ground talks to whichever satellite is overhead, and swaps to the next every few minutes. They fly low so that signals have less far to go. Many pass data on to each other with lasers.',
        ],
        [
          'design',
          'Each is a flat panel, packed in stacks for launch, with one or two long solar wings. The wings make it look like an open book. A small electric engine keeps it in place.',
        ],
        [
          'history',
          'The first large batch went up in May 2019. Each lasts about five years, and then it steers itself down to burn up.',
        ],
        [
          'look',
          'For a few days after a launch, they fly in a line of dots, called a train. Astronomers worry about the bright trails they leave in pictures, so newer ones are made to be dimmer.',
        ],
      ],
      kid: [
        'This satellite helps people get on the internet, even far from any town.',
        'There are thousands just like it.',
        'New ones fly in a long line, like a train of lights.',
      ],
      sources: [source('Starlink', 'https://www.starlink.com/technology')],
    },
  },
  {
    names: /^(NAVSTAR|GPS)\b/,
    article: {
      intro:
        'This is one of the American GPS satellites. About 30 of them tell phones, cars, ships and planes where they are.',
      parts: [
        [
          'work',
          'Each one sends out the time from an atomic clock, over and over. A phone compares how long the signals from at least four of them took to arrive, and works out its place from that. The clocks even have to allow for Einstein’s relativity.',
        ],
        [
          'design',
          'The gold or silver box holds the clocks. Rows of aerials on one side always face the Earth, and the two wings of solar panels turn to face the Sun.',
        ],
        [
          'history',
          'The first went up in 1978, for the United States military. Anyone can use it for free, and it has worked all over the world since the 1990s.',
        ],
      ],
      kid: [
        'This satellite helps phones know where they are.',
        'It has a super-accurate clock inside.',
        'Your phone listens to at least four of them at once.',
      ],
      sources: [GPS],
    },
  },
  {
    names: /\[GLONASS/,
    article: {
      intro:
        'GLONASS is Russia’s satellite navigation system. Like GPS, it tells receivers where they are, and most phones use both.',
      parts: [
        [
          'work',
          'About 24 satellites share three orbits, tilted more steeply than those of GPS. That makes them work better in the far north.',
        ],
        ['history', 'The first went up in 1982, and it was completed again in 2011.'],
      ],
      kid: ['This satellite helps phones and cars know where they are.', 'It belongs to Russia.'],
      sources: [source('GLONASS information centre', 'https://glonass-iac.ru/en/')],
    },
  },
  {
    names: /\(GALILEO/,
    article: {
      intro: {
        metric:
          'Galileo is Europe’s satellite navigation system, and the only large one run by civilians. It can place a receiver to within about a metre.',
        imperial:
          'Galileo is Europe’s satellite navigation system, and the only large one run by civilians. It can place a receiver to within about three feet.',
      },
      parts: [
        [
          'work',
          'As well as sending the time, it picks up distress signals from beacons on ships, planes and people, and tells them that help is on its way.',
        ],
        [
          'history',
          'Its first working satellites went up in 2011, and its services opened in 2016.',
        ],
      ],
      kid: [
        'This satellite helps phones know where they are.',
        'It can also hear calls for help from ships at sea.',
      ],
      sources: [source('EU Agency for the Space Programme', 'https://www.euspa.europa.eu/galileo')],
    },
  },
  {
    names: /^BEIDOU/,
    article: {
      intro:
        'BeiDou is China’s satellite navigation system. Its name is Chinese for the Plough, or Big Dipper, the stars that point the way north.',
      parts: [
        [
          'work',
          'It mixes three kinds of orbit: some satellites go round like those of GPS, and others stay over Asia all the time. It can also send short text messages.',
        ],
        [
          'history',
          'The first went up in 2000. The system has covered the whole world since 2020.',
        ],
      ],
      kid: [
        'This satellite helps phones know where they are.',
        'It’s Chinese, and it’s named after a pattern of stars.',
      ],
      sources: [source('BeiDou', 'http://en.beidou.gov.cn/')],
    },
  },
  {
    names: /^(QZS-|IRNSS-|NVS-\d)/,
    article: {
      intro:
        'This satellite helps receivers in one part of the world to find where they are. Japan’s QZSS and India’s NavIC each keep a few almost overhead at home.',
      parts: [
        [
          'work',
          'GPS alone can fail between tall buildings, or be a little out. A satellite that stays high in the sky fills the gap.',
        ],
      ],
      kid: ['This satellite helps phones know where they are, in Japan or India.'],
      sources: [source('QZSS', 'https://qzss.go.jp/en/')],
    },
  },
  {
    names: /^(GOES|EWS-G)/,
    article: {
      intro:
        'GOES satellites watch the weather of the Americas from one fixed spot high above the equator. They are run by NOAA in the United States.',
      parts: [
        [
          'work',
          'The latest take a picture of half the planet every ten minutes, and of a storm every 30 seconds. They also map lightning as it happens, and warn of storms on the Sun.',
        ],
        [
          'design',
          'One long wing of solar panels turns once a day to follow the Sun, and the cameras never stop facing the Earth.',
        ],
        [
          'history',
          'The first went up in 1975. Each has a letter until it is in place, and then a number.',
        ],
      ],
      kid: [
        'This satellite watches the weather, day and night.',
        'It stays above the same place on Earth all the time.',
        'It can see lightning from space!',
      ],
      sources: [NOAA],
    },
  },
  {
    names: /^(NOAA 2\d|SUOMI NPP)/,
    article: {
      intro:
        'This is one of America’s polar weather satellites. It sees every part of the Earth twice a day, and its measurements go into weather forecasts all over the world.',
      parts: [
        [
          'work',
          'It measures the temperature and damp of the air at every height, the ozone layer, sea temperatures, ice and wildfires. One of its cameras is so sensitive that it can see city lights and clouds by moonlight. The night side of the Earth in Gazer comes from it.',
        ],
        ['history', 'Suomi NPP went up in 2011, NOAA 20 in 2017 and NOAA 21 in 2022.'],
      ],
      kid: [
        'This satellite helps people know what the weather will be.',
        'It can see the lights of cities at night.',
      ],
      sources: [NOAA],
    },
  },
  {
    names: /^NOAA \d/,
    article: {
      intro:
        'This is one of America’s older polar weather satellites. For decades, anyone with a simple aerial could pick up pictures straight from them.',
      parts: [
        [
          'work',
          'They crossed both poles 14 times a day, and photographed clouds, sea temperatures and ice as the Earth turned below.',
        ],
        [
          'history',
          'NOAA 15 went up in 1998, NOAA 18 in 2005 and NOAA 19 in 2009. They were retired in 2025, after far longer than planned.',
        ],
      ],
      kid: ['This old satellite used to take pictures of clouds.', 'It has retired now.'],
      sources: [NOAA],
    },
  },
  {
    names: /^(METEOSAT|MTG-|METOP)/,
    article: {
      intro:
        'This is one of Europe’s weather satellites. Meteosat stays above one place on the equator, and MetOp goes round over the poles.',
      parts: [
        [
          'work',
          'Between them, they see storms as they grow, and measure the air all the way up. MetOp has done more than almost any other satellite to make forecasts better.',
        ],
        ['history', 'The first Meteosat went up in 1977, and the first MetOp in 2006.'],
      ],
      kid: ['This satellite helps people in Europe know what the weather will be.'],
      sources: [source('EUMETSAT', 'https://www.eumetsat.int/our-satellites')],
    },
  },
  {
    names: /^HIMAWARI/,
    article: {
      intro:
        'Himawari, Japanese for “sunflower”, watches the weather of Asia, Australia and the Pacific from one fixed spot above the equator.',
      parts: [
        [
          'work',
          'It sends a new picture of half the planet every ten minutes, which is how people follow typhoons.',
        ],
      ],
      kid: ['This satellite watches for big storms near Japan.', 'Its name means “sunflower”.'],
      sources: [
        source(
          'Japan Meteorological Agency',
          'https://www.jma.go.jp/jma/jma-eng/satellite/index.html',
        ),
      ],
    },
  },
  {
    names: /^CYGFM/,
    article: {
      intro:
        'This is one of the eight small satellites that NASA launched as CYGNSS, to measure the wind inside hurricanes.',
      parts: [
        [
          'work',
          'It listens to GPS signals that have bounced off the sea. The rougher the water, the stronger the wind. Unlike other sensors, it can see through heavy rain.',
        ],
        [
          'history',
          'All eight went up together in December 2016, on a rocket dropped from a plane.',
        ],
      ],
      kid: ['This little satellite measures the wind inside hurricanes.'],
      sources: [nasaScience('cygnss')],
    },
  },
  {
    names: /^LANDSAT/,
    article: {
      intro:
        'Landsat satellites have photographed all the land on Earth since 1972. Nothing else shows for so long how it has changed.',
      parts: [
        [
          'work',
          {
            metric:
              'Landsat 8 and 9 between them see every place every eight days, in enough detail to pick out a field: 30 metres to a pixel. Farmers, foresters and rescuers all use the pictures, which are free.',
            imperial:
              'Landsat 8 and 9 between them see every place every eight days, in enough detail to pick out a field: about 100 feet to a pixel. Farmers, foresters and rescuers all use the pictures, which are free.',
          },
        ],
        [
          'history',
          'Landsat 5 worked for almost 29 years, which is a record. Landsat 8 went up in 2013 and Landsat 9 in 2021.',
        ],
      ],
      kid: [
        'This satellite takes pictures of the land.',
        'They show how forests, ice and cities change over the years.',
      ],
      sources: [source('Landsat Science', 'https://landsat.gsfc.nasa.gov/')],
    },
  },
  {
    names: /^AQUA\b/,
    article: {
      intro:
        'Aqua, Latin for “water”, has studied the Earth’s water since 2002: its seas, clouds, rain, ice and snow.',
      parts: [
        [
          'work',
          'It has six instruments, and can tell how warm the sea is, how much ice there is at the poles and where wildfires are burning.',
        ],
      ],
      kid: ['This satellite studies water: the sea, clouds, rain and snow.'],
      sources: [nasaScience('aqua')],
    },
  },
  {
    names: /^AURA\b/,
    article: {
      intro:
        'Aura has studied the air since 2004. It measures the ozone layer, which protects us from the Sun’s harmful rays, and it has watched it slowly heal.',
      parts: [
        ['work', 'It also maps pollution, down to the smoke of single cities and power stations.'],
      ],
      kid: ['This satellite checks how clean the air is.'],
      sources: [nasaScience('aura')],
    },
  },
  {
    names: /^TERRA\b/,
    article: {
      intro:
        'Terra, Latin for “land”, was the first of NASA’s large Earth observers. It has watched the land, sea and air together since December 1999.',
      parts: [
        [
          'work',
          'Its five instruments follow plants, wildfires, volcanoes and dust, and how much of the Sun’s heat the Earth keeps.',
        ],
      ],
      kid: ['This satellite watches forests, volcanoes and fires.'],
      sources: [nasaScience('terra')],
    },
  },
  {
    names: /^GPM/,
    article: {
      intro:
        'The Global Precipitation Measurement satellite scans rain and snow in 3D. The United States and Japan launched it together in 2014.',
      parts: [
        [
          'work',
          'Its radar cuts through a storm in slices, like a hospital scanner. Other satellites are checked against it, to make a map of rain everywhere every half an hour.',
        ],
      ],
      kid: ['This satellite can see inside rain clouds.'],
      sources: [nasaScience('gpm')],
    },
  },
  {
    names: /^(FGRST|GLAST|FERMI)/,
    article: {
      intro:
        'The Fermi telescope looks for gamma rays, the most powerful kind of light. They come from exploding stars and from the edges of black holes.',
      parts: [
        [
          'work',
          'It sees the whole sky every three hours. In 2017 it caught the flash of two dead stars colliding, only 1.7 seconds after their gravitational waves reached the Earth.',
        ],
        ['history', 'It went up in 2008, and is named after the physicist Enrico Fermi.'],
      ],
      kid: ['This telescope looks for exploding stars and black holes.'],
      sources: [nasaScience('fermi')],
    },
  },
  {
    names: /^TDRS/,
    article: {
      intro:
        'This is one of NASA’s relay satellites. Low satellites can see a ground station for only a few minutes at a time, so they send their data up to this one, which can always see one.',
      parts: [
        ['design', 'The two large mesh dishes unfolded like umbrellas once it was in space.'],
        ['history', 'The first went up in 1983. They carry most of what the ISS and Hubble send.'],
      ],
      kid: [
        'This satellite passes messages between astronauts and the ground.',
        'Its dishes opened like umbrellas in space.',
      ],
      sources: [
        source('NASA: TDRS', 'https://www.nasa.gov/mission/tracking-and-data-relay-satellites/'),
      ],
    },
  },
  {
    names: /^SENTINEL-6/,
    article: {
      intro: {
        metric:
          'Sentinel-6 measures the height of the sea to within a few centimetres. It shows how fast the sea is rising.',
        imperial:
          'Sentinel-6 measures the height of the sea to within an inch or two. It shows how fast the sea is rising.',
      },
      parts: [
        [
          'work',
          'It bounces radar off the water and times the echo. It carries on a record that began in 1992.',
        ],
        ['history', 'Europe and the United States launched the first in November 2020.'],
      ],
      kid: ['This satellite measures how high the sea is.'],
      sources: [COPERNICUS],
    },
  },
  {
    names: /^SENTINEL/,
    article: {
      intro:
        'The Sentinels are Europe’s eyes on the Earth. Each number does a different job, and everything they see is free for anyone to use.',
      parts: [
        [
          'work',
          'Sentinel-1 uses radar, which works at night and through cloud. Sentinel-2 photographs land in colour, Sentinel-3 watches the sea, and Sentinel-5P measures the air.',
        ],
        ['history', 'The first went up in 2014.'],
      ],
      kid: ['This satellite looks after the Earth. It watches the land, the sea and the air.'],
      sources: [COPERNICUS],
    },
  },
  {
    names: /^ONEWEB/,
    article: {
      intro:
        'OneWeb is a network of more than 600 satellites that connects ships, planes and faraway places to the internet.',
      parts: [
        [
          'work',
          'They cross near the poles, about twice as high as Starlink. Every place on Earth can always see at least one.',
        ],
      ],
      kid: ['This satellite helps people get on the internet.'],
      sources: [source('Eutelsat OneWeb', 'https://oneweb.net/')],
    },
  },
  {
    names: /^IRIDIUM/,
    article: {
      intro:
        'Iridium satellites carry phone calls and messages from anywhere on Earth, even the poles. There are 66 in use, and a few spares.',
      parts: [
        ['work', 'They pass calls from one to the next, so few ground stations are needed.'],
        [
          'history',
          'The first ones, from 1997, had shiny aerials that caught the Sun and flashed brighter than Venus. Those “Iridium flares” ended when new satellites took over in 2019.',
        ],
      ],
      kid: ['This satellite lets explorers make phone calls from anywhere, even the North Pole.'],
      sources: [source('Iridium', 'https://www.iridium.com/')],
    },
  },
  {
    names: /^COSMOS/,
    article: {
      intro:
        'Russia, and the Soviet Union before it, has called more than 2,500 satellites Cosmos. Most were for the military, so what they did was often not said.',
      parts: [
        [
          'history',
          'The first went up in 1962. Many of the bright ones you can see now stopped working long ago.',
        ],
      ],
      kid: ['This satellite is from Russia. Many like it are very old.'],
      sources: [source('NASA space science archive', 'https://nssdc.gsfc.nasa.gov/nmc/')],
    },
  },
]

/** For the rest, by what kind of satellite each is. */
const BY_KIND: Readonly<Record<SatelliteKind, Article>> = {
  spaceStations: {
    intro: 'A space station is a place where people live and work in orbit.',
    parts: [],
    kid: ['People live and work here, high above the Earth.'],
    sources: [NASA_ISS],
  },
  starlink: {
    intro: 'This is one of SpaceX’s Starlink satellites, for getting online.',
    parts: [],
    kid: ['This satellite helps people get on the internet.'],
    sources: [source('Starlink', 'https://www.starlink.com/technology')],
  },
  navigation: {
    intro:
      'This satellite helps receivers, such as phones, to work out where they are. It sends out the time from a very exact clock.',
    parts: [],
    kid: ['This satellite helps phones know where they are.'],
    sources: [GPS],
  },
  weather: {
    intro:
      'This satellite watches the weather. It measures clouds, wind, temperature or rain, and what it finds goes into forecasts around the world.',
    parts: [
      [
        'work',
        'Those in low orbits pass over both poles, and see each place a few times a day in detail. Those far above the equator see half of the Earth all the time.',
      ],
    ],
    kid: ['This satellite helps people know what the weather will be.'],
    sources: [
      source('World Meteorological Organization: OSCAR', 'https://space.oscar.wmo.int/satellites'),
    ],
  },
  otherSatellites: {
    intro:
      'Gazer knows this satellite’s orbit, but not its story. Most like it take pictures of the Earth, pass on messages or do science.',
    parts: [
      [
        'design',
        'Almost every satellite has the same parts: solar panels for power, aerials to talk to the ground, small engines or spinning wheels to turn it, and shiny wrapping to keep its temperature steady.',
      ],
    ],
    kid: ['This satellite goes round and round the Earth.', 'It gets its power from sunlight.'],
    sources: [source('NASA space science archive', 'https://nssdc.gsfc.nasa.gov/nmc/')],
  },
}

export const SATELLITE_FAMILIES: readonly Article[] = [
  ...FAMILIES.map(({ article }) => article),
  ...Object.values(BY_KIND),
]

/** What there is to learn about a satellite, from its name and kind. */
export const findSatelliteArticle = (name: string, kind: SatelliteKind): Article =>
  FAMILIES.find(({ names }) => names.test(name))?.article ?? BY_KIND[kind]
