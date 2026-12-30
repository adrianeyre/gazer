import type { NotVisibleReason } from '../astro/visibility.ts'

/** A count with its word, such as "1 plane" or "3 planes". */
const count = (amount: number, one: string, many: string) =>
  `${amount.toLocaleString('en-GB')} ${amount === 1 ? one : many}`

/** The countries whose names need "the" in the middle of a sentence. */
const NEEDS_THE =
  /^(the |united |central african|comoros|dominican rep|dr congo|maldives|marshall|netherlands|philippines|republic of|seychelles|solomon)/i
/** A country's name in the middle of a sentence, such as "the Gambia". */
const inSentence = (name: string) =>
  NEEDS_THE.test(name) ? `the ${name.replace(/^the /i, '')}` : name

/** A list in a sentence, such as "France, Spain and Italy". */
const joinWords = (words: readonly string[]) =>
  new Intl.ListFormat('en-GB', { type: 'conjunction' }).format(words)

/**
 * Everything the site says in British English, but for the facts, which are in `facts.ts`. Names of
 * stars, constellations, satellites and places come from their own data.
 */
export const en = {
  /** For dates, times and numbers. */
  locale: 'en-GB',
  appName: 'Gazer',
  /** The first thing a screen reader or a search engine reads. */
  headline: 'Gazer: live 3D sky map',
  tagline:
    'See everything overhead: satellites, the Sun, the Moon, planets, stars and constellations.',
  close: 'Close',
  /** The cross at the top of a dialog, whose bottom has a "Close" of its own. */
  closeDialog: 'Close dialog',
  done: 'Done',
  reset: 'Reset',

  bodies: {
    Sun: 'Sun',
    Moon: 'Moon',
    Mercury: 'Mercury',
    Venus: 'Venus',
    Earth: 'Earth',
    Mars: 'Mars',
    Jupiter: 'Jupiter',
    Saturn: 'Saturn',
    Uranus: 'Uranus',
    Neptune: 'Neptune',
  },
  /** What kind of thing each is. */
  kinds: {
    star: 'Star',
    sun: 'Our star',
    moon: 'Earth’s moon',
    planet: 'Planet',
    constellation: 'Constellation',
    aircraft: 'Plane',
    satellites: {
      spaceStations: 'Space station',
      starlink: 'Starlink satellite',
      navigation: 'Navigation satellite',
      weather: 'Weather satellite',
      otherSatellites: 'Satellite',
    },
  },
  /** Clockwise from north. */
  compass: [
    { short: 'N', name: 'north' },
    { short: 'NE', name: 'north-east' },
    { short: 'E', name: 'east' },
    { short: 'SE', name: 'south-east' },
    { short: 'S', name: 'south' },
    { short: 'SW', name: 'south-west' },
    { short: 'W', name: 'west' },
    { short: 'NW', name: 'north-west' },
  ],
  moonPhases: [
    'New moon',
    'Waxing crescent',
    'First quarter',
    'Waxing gibbous',
    'Full moon',
    'Waning gibbous',
    'Last quarter',
    'Waning crescent',
  ],
  units: {
    km: (amount: string) => `${amount} km`,
    miles: (amount: string) => `${amount} miles`,
    millionKm: (amount: string) => `${amount} million km`,
    millionMiles: (amount: string) => `${amount} million miles`,
    metres: (amount: string) => `${amount} m`,
    feet: (amount: string) => `${amount} ft`,
    kmPerHour: (amount: string) => `${amount} km/h`,
    milesPerHour: (amount: string) => `${amount} mph`,
    kmPerSecond: (amount: string) => `${amount} km/s`,
    milesPerSecond: (amount: string) => `${amount} miles/s`,
    celsius: (amount: string) => `${amount} °C`,
    fahrenheit: (amount: string) => `${amount} °F`,
    squareKm: (amount: string) => `${amount} km²`,
    squareMiles: (amount: string) => `${amount} square miles`,
    million: (amount: string) => `${amount} million`,
    billion: (amount: string) => `${amount} billion`,
  },
  times: {
    dateAndTime: (date: string, time: string) => `${date} at ${time}`,
  },

  crash: {
    title: 'Something went wrong',
    body: 'Sorry, Gazer stopped working. Reloading usually fixes it.',
    reload: 'Reload Gazer',
  },
  noWebGl: {
    title: 'Gazer can’t draw the sky here',
    why: 'Gazer needs WebGL 2 to show the sky in 3D, and this browser doesn’t have it or has it switched off.',
    advice: 'Try updating your browser, turning on hardware acceleration, or using another device.',
    works:
      'Everything but the picture still works. You can read what’s overhead as a list, search for things, open their cards and see when to look up.',
  },
  /** The browser can take the graphics card away at any time, such as when a phone is short of memory. */
  graphicsLost: {
    title: 'The picture has stopped',
    why: 'Your browser stopped Gazer from drawing. This can happen when a device is short of memory, or after it has been asleep.',
    works:
      'Everything else still works, and you can read what’s overhead as a list. The picture may come back by itself. If it doesn’t, try again, or close some other tabs first.',
    tryAgain: 'Try again',
  },
  windows: {
    arrange: 'Move and resize',
    tiles: {
      left: 'Put on the left',
      right: 'Put on the right',
      middle: 'Put in the middle',
      fill: 'Fill the screen',
    },
    smaller: 'Make smaller',
    larger: 'Make larger',
    putBack: 'Put back where it was',
    keys: 'The arrow keys move this window. With Shift, they resize it.',
  },
  performance: {
    suggest:
      'Gazer is running slowly on this device. Performance mode draws less, so it’s smoother.',
    use: 'Turn it on',
    no: 'No thanks',
  },

  /** Shown once, when the first planes arrive. */
  planesNotice: {
    about:
      'Live planes come from AvioADSB, a free service run with volunteers. It gives each network about 90 minutes of planes a day. After that, they come back later.',
    close: 'Got it',
  },

  /** What each area that can be dragged is, and how to use it. */
  areas: {
    sky: 'Sky. Drag, or press the arrow keys, to look around. Pinch, scroll, or press plus or minus, to zoom. Tap something, or press Enter with it in the middle, to see it up close and find out about it. “What’s overhead”, in the menu, lists it all as text.',
    globe: (hasPlanes: boolean) =>
      `Globe. Drag, or press the arrow keys, to turn it. Pinch, scroll, or press plus or minus, to zoom. Tap something, or press Enter with it in the middle, to see it up close. Zoom out to find the Sun, the Moon and the planets. There are ${hasPlanes ? 'planes and ' : ''}satellites on the way.`,
    solar:
      'Solar system. Drag, or press the arrow keys, to turn it. Pinch, scroll, or press plus or minus, to zoom. Tap the Sun, the Moon or a planet, or press Enter with it in the middle, to see what it is. “Go to” lists them all.',
    detail: (name: string) =>
      `${name}, close up. Drag, or press the arrow keys, to turn it. Pinch, scroll, or press plus or minus, to zoom.`,
  },

  zoom: { label: 'Zoom', in: 'Zoom in', out: 'Zoom out' },
  views: { label: 'View', sky: 'Sky', globe: 'Globe', solar: 'Planets' },
  heading: (name: string, degrees: number) => `Facing ${name}, ${degrees} degrees`,
  goToYourPlace: 'Go to your place',

  globe: {
    ring: 'Planes show only inside this ring',
    mapFailed: 'Part of the map couldn’t be loaded. To try again, go to the sky and back.',
    citiesFailed:
      'The Cities couldn’t be loaded. To try again, zoom out and in, or go to the sky and back.',
    bordersFailed:
      'The borders and names of countries couldn’t be loaded. To try again, go to the sky and back.',
  },
  solar: {
    scale: 'Scale',
    readable: 'Readable',
    toScale: 'To scale',
    notes: {
      readable: 'Sizes and distances are not real.',
      true: 'Real sizes and distances. A ring marks what is too small to see. Choose “Go to” for a closer look.',
    },
    goTo: 'Go to',
    everything: 'All the orbits',
  },
  detail: {
    /** On the card, before a name such as "the Moon". */
    fly: (name: string) => `Fly to ${name}`,
    /** Names that need "the", or are shorter, in the middle of a sentence. */
    names: { Sun: 'the Sun', Moon: 'the Moon', iss: 'the ISS', satellite: 'this satellite' },
    back: { sky: 'Back to the sky', globe: 'Back to the globe', solar: 'Back to the planets' },
    loading: 'Loading a closer look…',
    failed: 'The detailed version couldn’t be loaded, so this is a simple one.',
    noPlane:
      'The 3D model of this plane couldn’t be loaded. To try again, go back and choose it again.',
    /** How much a model is like the plane. */
    planeModel: {
      type: 'A 3D model of this type of plane, flying the way it really is now. Nobody shares a free model of each single plane, so its colours aren’t its airline’s.',
      like: 'Nobody has shared a free 3D model of this type, so this is one much like it. Its colours aren’t its airline’s.',
      unknown: 'This plane doesn’t say what type it is, so this is only a common one.',
    },
    photos: (registration: string) => `Photos of ${registration} on JetPhotos`,
    /** For a satellite that nobody has shared a model of. */
    likeIt:
      'Nobody has shared a 3D model of this very one, so this shows what others like it look like.',
  },

  /** Why the view stopped following something. */
  following: {
    stopped: 'Stopped following.',
    set: (name: string) => `${name} has gone below the horizon, so Gazer stopped following it.`,
    planesAreLive: (name: string) => `Planes are live only, so Gazer stopped following ${name}.`,
    lost: (name: string) => `Gazer has lost track of ${name}, so it stopped following it.`,
  },

  menu: {
    open: 'Menu',
    legends: {
      sky: 'Show in the sky',
      globe: 'Show on the globe',
      solar: 'Show in the solar system',
    },
    layers: {
      aircraft: 'Planes',
      satellites: 'Satellites',
      planets: 'Planets',
      stars: 'Stars',
      constellations: 'Constellations',
      borders: 'Borders',
      countryNames: 'Country names',
      cities: 'Cities',
      labels: 'Labels',
      grid: 'Grid',
      spaceStations: 'Space stations',
      starlink: 'Starlink',
      navigation: 'Navigation',
      weather: 'Weather',
      otherSatellites: 'Other satellites',
      constellationLines: 'Constellation lines',
      constellationNames: 'Constellation names',
      starNames: 'Star names',
    },
    groups: 'Satellites by group',
    fullCatalogue: 'Full catalogue',
    download: (size: string) => `${size} download`,
    notAvailable: 'Not available',
    loaded: (amount: string) => `${amount} loaded`,
    downloading: 'Downloading…',
    inOrbit: (amount: string) => `${amount} in orbit`,
    overhead: (amount: string) => `${amount} overhead`,
    inRange: (amount: string) => `${amount} in range`,
    liveOnly: 'Live only',
    redTheme: 'Red night theme',
  },

  list: {
    title: 'What’s overhead',
    intro: (when: string, place: string) => `Everything above the horizon ${when}, from ${place}.`,
    now: 'now',
    at: (time: string) => `on ${time}`,
    filters: 'This list has only what is switched on in “Menu”.',
    needsPlace: 'Choose a place first, so that Gazer knows whose sky to list.',
    groups: {
      solarSystem: 'Sun, Moon and planets',
      aircraft: 'Planes',
      satellites: 'Satellites',
      constellations: 'Constellations',
      stars: 'Named stars',
    },
    planesNote: 'Nearest first. Gazer can’t tell whether you can see a plane from where you are.',
    none: 'None overhead.',
    allOff: 'Everything is switched off in “Menu”.',
    visible: 'Should be visible',
    away: (distance: string) => `${distance} away`,
    gone: 'No longer overhead',
    lost: 'Gazer has lost track of it',
    more: (group: string) => `Show more: ${group.charAt(0).toLowerCase()}${group.slice(1)}`,
  },

  /** The card of a City on the globe. What it shares with those of other Landmarks is in `landmark`. */
  cityCard: {
    city: 'City',
    capital: 'Capital City',
    loading: 'Loading the City…',
    failed: 'The list of Cities couldn’t be loaded.',
    missing: 'This City is no longer in Gazer’s list.',
    skyFromHere: 'See the sky from here',
    timeAndLight: (time: string, light: string) => `${time}, ${light}`,
    day: 'daytime',
    night: 'night',
    here: 'You’re here',
    labels: {
      capitalOf: 'Capital of',
      country: 'Country',
      territory: 'Territory',
      region: 'Region',
      population: 'Population',
      height: 'Height above the sea',
      time: 'Local time',
      distance: 'Distance from you',
    },
    /** Kid mode leaves out every detail that is not here. */
    kidLabels: {
      capitalOf: 'Capital of',
      country: 'Country',
      territory: 'Territory',
      population: 'People',
      time: 'Time there',
      distance: 'How far',
    },
  },

  landmarkList: {
    title: 'Landmarks',
    intro:
      'Every continent, Country, Territory and City on the globe. Choose one to turn the globe to it and open its card.',
    narrow: 'Narrow the list',
    narrowHint: 'Type part of a name, such as “Jap” or “Paris, France”.',
    about: (name: string) => `About ${name}`,
    lands: (amount: number) => count(amount, 'Country or Territory', 'Countries and Territories'),
    cityCount: (amount: number) => count(amount, 'City', 'Cities'),
    citiesIn: (land: string) => `Cities in ${land}`,
    capital: 'Capital',
    people: (amount: string) => `${amount} people`,
    noLands: 'There are no Countries in Antarctica. Many share it for science, under a treaty.',
    noCities:
      'Gazer’s list has no Cities here. It has those with 15,000 people or more, and Capitals.',
    more: (land: string) => `Show more Cities in ${land}`,
    loading: 'Loading the Cities…',
    failed: 'The list of Cities couldn’t be loaded, so they are missing here.',
    tryAgain: 'Try again',
    none: 'Nothing found. Check the spelling.',
    found: (amount: number) => `${count(amount, 'match', 'matches')}.`,
    tooMany: (shown: number, found: number) =>
      `Showing ${shown} of ${found.toLocaleString('en-GB')} matches. Keep typing to narrow them.`,
  },

  settings: {
    look: 'Look',
    mode: 'Mode',
    system: 'System',
    light: 'Light',
    dark: 'Dark',
    modeNote: '“System” follows your device. The sky itself stays as it really is.',
    theme: 'Theme',
    themes: {
      midnight: 'Midnight',
      aurora: 'Aurora',
      nebula: 'Nebula',
      solstice: 'Solstice',
      mars: 'Mars',
      eclipse: 'Eclipse',
    },
    themeNote: '“Eclipse” has the strongest contrast.',
    themeWhileRed: 'Switch off the red night theme to see these colours.',
    sections: 'Sections',
    sky: 'Units and labels',
    comfort: 'Comfort',
    windows: 'Windows',
    windowPlaces: 'Where windows are',
    windowPlacesNote:
      'Drag a window by its title, or resize it by its edges. This device remembers where you leave each one.',
    putWindowsBack: 'Put them all back',
    units: 'Units',
    metric: 'Metric',
    imperial: 'Imperial',
    unitsNote: { metric: 'Kilometres, metres and °C', imperial: 'Miles, feet and °F' },
    labelDensity: 'Labels',
    few: 'Few',
    normal: 'Normal',
    many: 'Many',
    labelDensityNote: 'How many names show at once. “Labels”, above, switches them off altogether.',
    kidMode: 'Kid mode',
    kidModeNote: 'Simpler words, bigger buttons and fun facts.',
    redTheme: 'Red night theme',
    redThemeNote: 'Keeps your eyes used to the dark.',
    reducedMotion: 'Reduced motion',
    reducedMotionNote: 'Views fade or jump, and don’t fly or turn.',
    reducedMotionByDevice: 'Your device asks for this already, so it’s always on.',
    performanceMode: 'Performance mode',
    performanceModeNote: 'Saves the battery by drawing fewer things, less often.',
    remembered: 'This device remembers your choices.',
    reset: 'Reset all settings',
    wasReset: 'The settings are back to how they started.',
    replayTour: 'Show the tour again',
    more: 'About this site',
  },

  about: {
    title: 'About Gazer',
    what: (hasPlanes: boolean) =>
      `Gazer shows what is in the sky above you: ${hasPlanes ? 'planes, ' : ''}satellites, the Sun, the Moon, planets, stars and constellations. It is free, has no adverts of its own and needs no account.`,
    warningTitle: 'Not for navigation',
    warning:
      'Don’t use Gazer for navigation, flight planning or anything where safety matters. Flight data comes from volunteers, and may be late, wrong or missing.',
    estimatesTitle: 'How right is it?',
    planeEstimate: 'Planes move between updates by estimate, and a few don’t share where they are.',
    estimates: [
      'Satellites are worked out from orbits that are up to a few days old.',
      '“Should be visible” assumes a clear sky. It ignores cloud, moonlight and street lights.',
      'A phone’s compass can be out by several degrees.',
    ],
    codeTitle: 'Open code',
    code: 'Anyone can read Gazer’s code and suggest changes:',
  },
  footer: {
    label: 'About Gazer',
    design: 'Website design',
    /** For a screen reader. */
    designNote: ', code on GitHub, opens in a new tab',
    version: (version: string) => `Version: ${version}`,
    versionNote: ', what has changed',
    changelog: 'What has changed',
  },
  credits: {
    title: 'Credits and licences',
    intro: 'Gazer is built on other people’s work. Thank you to all of them.',
    source: 'Source',
    author: 'By',
    licence: 'Licence',
    credit: 'Credit',
    changed: 'Changed',
    codeTitle: 'Code',
    code: 'The notices of all the open-source code inside Gazer:',
    codeLink: 'Open-source notices',
    constellationNotice: 'Notice for the constellations',
    fontNotice: 'Notice for the font',
    flagNotice: 'Notice for the flags',
  },

  status: {
    label: 'Status:',
    panel: 'Status',
    looking: 'Looking for planes…',
    overhead: (amount: number) => `${count(amount, 'plane', 'planes')} overhead`,
    inRange: (amount: number) => `${count(amount, 'plane', 'planes')} in range`,
    announce: {
      scrubbed: 'Planes are live only',
      switchedOff: 'Planes are switched off',
      offline: 'Offline: planes need a connection',
      usedUp: (time: string) => `No more planes until ${time}`,
      unavailable: 'Planes unavailable',
      delayed: 'Planes delayed',
      none: 'No planes overhead',
      noneInRange: 'No planes in range',
      showing: 'Showing planes',
      notOffered: 'No live planes yet',
      offlineWithoutPlanes: 'Offline',
    },
    explain: {
      scrubbed: 'Planes are hidden while the sky shows another time. Go back to live to see them.',
      switchedOff: 'To see planes, open “Menu” and switch them on.',
      offline:
        'You’re offline, and planes need a connection. The Sun, Moon, planets and stars still work, and so do satellites if their data was downloaded in the last 7 days.',
      usedUp: (time: string) =>
        `Each network can ask for planes only so many times a day, and today’s requests are used up. Planes return at ${time}. The rest of the sky still works.`,
      unavailable: (when: string) =>
        `Planes can’t be loaded at the moment. Gazer will try again ${when}. The rest of the sky still works.`,
      at: (time: string) => `at ${time}`,
      withinAMinute: 'within a minute',
      delayed: 'The latest update is late, so planes are shown where they should be by now.',
      none: (range: string) =>
        `No planes are above your horizon within ${range}. A few planes don’t share where they are.`,
      noneInRange: (range: string) =>
        `There are no planes within about ${range} of your place, which is all that Gazer can ask about at once. A few planes don’t share where they are.`,
      showing: (range: string) =>
        `These are the planes above your horizon within ${range}. Between updates, Gazer works out where they should be.`,
      showingInRange: (range: string) =>
        `These are the planes within about ${range} of your place, inside the ring. There are planes elsewhere too, but Gazer can’t ask about them. Between updates, it works out where they should be.`,
      looking: 'Gazer is asking which planes are near you.',
      notOffered:
        'This version of Gazer doesn’t show live planes yet. Satellites, the Sun, Moon, planets and stars all work.',
      offlineWithoutPlanes:
        'You’re offline. The Sun, Moon, planets and stars still work, and so do satellites if their data was downloaded in the last 7 days.',
    },
    planeSource: 'Plane source',
    under: ', under ',
    airlines: 'Airlines and routes',
    airlinesNote:
      ', with routes by David Taylor and Jim Mason. It is sent the callsign of a plane you pick out, and nothing about where you are',
    requestsLeft: 'Requests left today',
    notKnown: 'Not known yet',
    lastUpdate: 'Last plane update',
    noneYet: 'None yet',
    orbitalData: 'Orbital data',
    orbitalSource: 'CelesTrak',
    notDownloaded: ', not downloaded yet',
    downloaded: (ago: string) => `, downloaded ${ago}`,
  },
  satellites: {
    unavailable:
      'Satellites can’t be loaded at the moment. The rest of the sky still works. Check your connection. Gazer will keep trying.',
    stopped:
      'Satellites have stopped working. The rest of the sky still works. Reload the page to bring them back.',
    all: 'Satellites',
    some: 'Some satellites',
    hiddenLive: (which: string) =>
      `${which} are hidden, because their data is more than 7 days old. The rest of the sky still works. Gazer will get new data once it has a connection.`,
    hiddenScrubbed: (which: string) =>
      `${which} are hidden, because this time is more than 7 days from their data. Go back to live to see them.`,
    noCatalogue: (time: string) =>
      `The full satellite catalogue can’t be loaded at the moment, so only the usual satellites show. Gazer will try again after ${time}.`,
    old: (days: number) =>
      `Satellite data is ${days} days old, so satellites may be out of place. The rest of the sky is right. Gazer will get new data once it has a connection.`,
  },

  time: {
    change: 'Change time. Now: ',
    live: 'Live',
    scrubbed: 'Scrubbed',
    back: 'Back to live',
    controls: 'Time controls',
    slower: 'Slower, or backwards',
    faster: 'Faster, or forwards',
    play: 'Play',
    pause: 'Pause',
    paused: 'Paused',
    timeOfDay: 'Time of day',
    date: 'Date',
    speeds: {
      1: 'Normal speed',
      60: '1 minute a second',
      600: '10 minutes a second',
      3600: '1 hour a second',
      86_400: '1 day a second',
    } as Partial<Record<number, string>>,
    otherSpeed: (speed: number) => `${speed} times normal speed`,
    backwards: (speed: string) => `${speed}, backwards`,
    zone: (zone: string) => `Times are in your place’s time zone, ${zone}.`,
    deviceZone: 'Times are in your device’s own time zone.',
    tooLate: 'The clock has stopped, because Gazer can’t show the sky after the year 2100.',
    tooEarly: 'The clock has stopped, because Gazer can’t show the sky before the year 1900.',
  },

  phone: {
    start: 'Point your phone',
    stop: 'Stop pointing',
    fix: 'Fix compass',
    advice:
      'Your compass may be wrong. Move away from metal, magnets and electronics, and take off a magnetic case. Then tip and turn your phone in a figure of eight a few times.',
    howToFix:
      'Point the back of your phone straight at something you can see, such as the Moon. Then drag the sky sideways until it’s in the ring.',
    turnLeft: 'Turn left',
    turnRight: 'Turn right',
    left: (degrees: number) => `${degrees}° left`,
    right: (degrees: number) => `${degrees}° right`,
    drifting: 'Still drifting? Move away from metal and magnets.',
    problems: {
      refused:
        'Gazer isn’t allowed to use your phone’s motion sensors. You can still drag to look around. To change your mind on an iPhone, close your browser completely, open Gazer again and choose “Allow”. On other phones, allow motion sensors for this site in your browser’s settings.',
      unavailable:
        'This device didn’t say which way it’s pointing. It may have no compass, or your browser may be blocking motion sensors. You can still drag to look around.',
    },
  },

  place: {
    change: 'Change place. Now:',
    choose: 'Choose a place',
    title: 'Where are you looking from?',
    why: 'Gazer needs a place to work out what is in the sky above it.',
    privacyWithoutPlanes:
      'If you use your location, your browser will ask you first. Your exact position stays on this device, and nothing about it is sent anywhere.',
    privacy: (square: string) =>
      `If you use your location, your browser will ask you first. Your exact position stays on this device. To find planes, Gazer only ever sends a square about ${square} wide.`,
    now: 'Now:',
    forget: 'Forget this place',
    forgotten: 'Gazer has forgotten your place.',
    finding: 'Finding your location…',
    yourLocation: 'Your location',
    deviceLocation: 'Use my location',
    tryAgain: 'Try my location again',
    byHand: 'Choose a place by hand',
    notNow: 'Not now',
    problems: {
      refused:
        'Gazer isn’t allowed to use your location. That’s fine: everything still works if you choose a place by hand instead. To change your mind, allow location for this site in your browser’s settings.',
      unavailable:
        'Your device couldn’t work out where it is. Try again, or choose a place by hand instead.',
      slow: 'Finding your location is taking a while. You can keep waiting, or choose a place by hand instead.',
    },
  },
  cities: {
    label: 'City or town',
    list: 'Matching places',
    failed: 'The city list didn’t load. Try again, or type coordinates below.',
    tryAgain: 'Try again',
    loading: 'Loading the city list…',
    hint: 'Start typing a name. You can add a country, as in “Paris, France”.',
    none: 'No places found. Check the spelling, try a larger town nearby, or type coordinates below.',
    tooMany: (shown: number, found: number) =>
      `Showing ${shown} of ${found} places. Keep typing to narrow them.`,
    found: (found: number) => `${count(found, 'place', 'places')} found.`,
  },
  coordinates: {
    label: 'Coordinates',
    hint: 'Latitude, then longitude, such as 51.48, -0.01 or 51.48 N, 0.01 W.',
    use: 'Use these coordinates',
    empty: (example: string) => `Type a latitude and a longitude, such as ${example}.`,
    unreadable: (example: string) =>
      `Those don’t look like coordinates. Type a latitude, a comma and a longitude, with dots for decimals, such as ${example}.`,
    oneOfEach: 'Give one latitude (N or S) and one longitude (E or W).',
    latitude: 'The latitude must be between -90 and 90. It comes before the longitude.',
    longitude: 'The longitude must be between -180 and 180.',
    signAndLetter: 'Use a minus sign or a letter (N, S, E or W), but not both.',
    minutes: 'Minutes and seconds must be less than 60.',
  },

  search: {
    open: 'Search',
    title: 'Find something',
    label: 'Name or callsign',
    list: 'Matches',
    numbered: (kind: string, number: string) => `${kind}, number ${number}`,
    hint: (hasPlanes: boolean) =>
      `Type the name of a planet, star, constellation or satellite${hasPlanes ? ', or the callsign of a plane nearby' : ''}. Countries, cities and continents work too, as in “Paris, France”.`,
    /** A name, and the other one that was typed. */
    alsoCalled: (name: string, other: string) => `${name} (${other})`,
    continent: 'Continent',
    country: (continent: string) => `Country in ${continent}`,
    territory: (continent: string) => `Territory in ${continent}`,
    capital: (area: string) => `Capital City in ${area}`,
    city: (area: string) => `City in ${area}`,
    citiesLoading: 'Cities are still loading.',
    citiesFailed: 'Cities couldn’t be loaded, so they aren’t in the results.',
    none: 'Nothing found.',
    noneScrubbed: 'Nothing found. Planes can be found only when time is live.',
    tooMany: (shown: number, found: number) => `Showing ${shown} of ${found} matches. Keep typing.`,
    found: (found: number) => `${count(found, 'match', 'matches')}.`,
  },

  passes: {
    open: 'Passes',
    name: 'Visible Passes',
    title: 'When to look up',
    intro:
      'Satellites shine when they are in sunlight and your sky is dark. These times ignore cloud, and Gazer can’t say how bright each one will be.',
    needsPlace: 'Choose a place first, so that Gazer knows whose sky to look at.',
    loading: 'Loading the satellites…',
    working: 'Working out the next 7 days…',
    tooOld: 'Gazer can’t tell, because its satellite data is more than 7 days old.',
    none: (span: string) => `No Visible Passes in ${span}.`,
    found: (amount: number, span: string) =>
      `${count(amount, 'Visible Pass', 'Visible Passes')} in ${span}, soonest first.`,
    stationsOnly: 'Only space stations, such as the ISS',
    aSatellite: 'A satellite',
    more: 'Show more',
    next: 'Next Visible Pass',
    nextForKids: 'When to look for it',
    workingOut: 'Working it out…',
    noneIn: (span: string) => `None in ${span}.`,
    notKnown: 'Not known, because its data is more than 7 days old.',
    nextIs: (when: string, times: string) =>
      `Should be visible ${when}, if the sky is clear (${times}).`,
    nextIsForKids: (when: string) =>
      `You should be able to see it ${when}, if there are no clouds. It looks like a bright star that moves.`,
    show: 'Show in the sky',
    addToCalendar: 'Add to calendar',
    describe: (name: string, when: string) => `${name} should be visible ${when}`,
    nowUntil: (time: string) => `now, until ${time}`,
    dayAt: (day: string, time: string) => `${day} at ${time}`,
    tonight: 'tonight',
    morning: 'this morning',
    afternoon: 'this afternoon',
    tomorrow: 'tomorrow',
    on: (date: string) => `on ${date}`,
    fromTo: (from: string, to: string) => `${from} to ${to}`,
    peak: (time: string, degrees: number, direction: string) =>
      `Highest at ${time}, ${degrees}° up in the ${direction}`,
    path: (from: string, to: string) => `Goes from ${from} to ${to}`,
    intoShadow: (path: string) => `${path}, then fades into the Earth’s shadow`,
    nextDay: 'the next day',
    nextDays: (days: number) => `the next ${days} days`,
    calendarTitle: (name: string) => `${name} should be visible`,
    calendarNote: (name: string, times: string) =>
      `${name} should be visible from ${times}, if the sky is clear.`,
  },

  /** Onboard Cameras. Kid mode has its own words for some, in `camerasForKids`. */
  cameras: {
    title: 'Cameras',
    intro: 'See what these satellites see at this moment.',
    /** What the button on a card says. */
    open: { video: 'Watch its camera', picture: 'See its latest picture' },
    /** For the list in the menu, which has more than one. */
    openNamed: {
      iss: 'Watch the ISS',
      'goes-19': 'See GOES-19’s picture',
      'goes-18': 'See GOES-18’s picture',
    },
    windows: { iss: 'ISS camera', 'goes-19': 'GOES-19 camera', 'goes-18': 'GOES-18 camera' },
    kinds: { video: 'Live video', picture: 'Latest picture, about every 10 minutes' },
    about: {
      iss: 'The International Space Station’s own cameras, inside and out, from NASA.',
      'goes-19': 'The Americas and the Atlantic, from a weather satellite that never leaves them.',
      'goes-18': 'The Pacific Ocean, from a weather satellite that never leaves it.',
    },
    onlyNow: 'Cameras only show now.',
    clockMoved: 'The camera stopped, because the clock moved. Cameras only show now.',
    covered: 'The video stopped, because another window had to cover it. You can play it again.',
    offline: 'Cameras need a connection, and you’re offline.',
    notForKids: 'The space station’s video isn’t in Kid mode, because it plays on YouTube.',
    noRoom:
      'There’s no room for the video here. Make the window larger, turn your phone, or watch it on YouTube.',
    picture: 'Camera picture',
    streams: { label: 'Which camera', inside: 'Inside and outside', forward: 'Looking forward' },
    /** Gazer's own picture, before the video. */
    poster: 'The International Space Station above the Earth, drawn by Gazer',
    beforePlaying:
      'NASA’s video plays on YouTube. Once you press play, YouTube stores data on this device, can see your IP address and may show advertisements. Playing it means that you accept its terms.',
    youTubeTerms: 'YouTube’s terms',
    googlePrivacy: 'Google’s Privacy Policy',
    tooBright:
      'This video is bright, and Gazer can’t make it red. It will spoil your eyes for the dark.',
    play: 'Play video',
    player: 'Video from the ISS, on YouTube',
    whatYouSee: 'What you may see',
    explain: [
      'Blue screen: the station has lost its signal for a while. It comes back by itself.',
      'Black screen: usually the night side of the Earth. The station has a night every 90 minutes or so.',
      'Not always live: NASA sometimes shows a recording, and says so in the picture.',
    ],
    openOnYouTube: 'Open on YouTube',
    openAtNoaa: 'See it at NOAA',
    videoCredit: 'Video: NASA',
    pictureCredit: 'Picture: CIRA/NOAA',
    /** The credit that NOAA STAR asks for, as well as the one above. */
    pictureSource: 'From the NOAA/NESDIS Center for Satellite Applications and Research.',
    /** For whoever cannot see the picture. */
    views: {
      'goes-19':
        'The whole Earth from GOES-19, facing North and South America and the Atlantic Ocean',
      'goes-18': 'The whole Earth from GOES-18, facing the Pacific Ocean and western North America',
    },
    loading: 'Loading the latest picture…',
    failed: 'The picture couldn’t be loaded.',
    failedToRefresh: 'Gazer couldn’t get a newer picture, so this is the last one.',
    nextLook: (time: string) => `You can try again at ${time}.`,
    willLook: (time: string) => `Gazer will try again at ${time}.`,
    /** When it was taken, if that was today. */
    today: (time: string) => `at ${time}`,
    taken: (when: string, ago: string) => `Taken ${when}, ${ago}.`,
    justNow: 'just now',
    minutesAgo: (minutes: number) => `${count(minutes, 'minute', 'minutes')} ago`,
    hoursAgo: (hours: number) => `over ${count(hours, 'hour', 'hours')} ago`,
    old: 'This picture is more than an hour old.',
    oldAndUndated:
      'NOAA has sent no picture in the last hour, so this is an older one. The time along its foot is in UTC.',
    stillLatest: 'This is still the latest picture.',
    lookNow: 'Look for a newer one',
    larger: 'Larger pictures (about 2.5 MB each)',
    smaller: 'Smaller pictures (about 0.4 MB each)',
    saving: 'Your browser is saving data, so Gazer looks for a new picture only when you ask.',
    notForForecasts:
      'Not for forecasting, or for anything where safety matters. City lights at night are a stored background, and not what is lit now.',
  },
  camerasForKids: {
    intro: 'See the Earth the way these satellites see it.',
    open: { video: 'Watch its camera', picture: 'See its photo of Earth' },
    kinds: { video: 'Video', picture: 'A new photo every 10 minutes' },
    about: {
      iss: 'Cameras on the space station.',
      'goes-19': 'It looks down at America all day and all night.',
      'goes-18': 'It looks down at the biggest ocean all day and all night.',
    },
    onlyNow: 'Cameras can only show now.',
    clockMoved: 'You moved the clock, so the camera stopped. Cameras can only show now.',
    offline: 'Cameras need the internet, and you’re not connected.',
    loading: 'Getting the newest photo…',
    failed: 'The photo didn’t come. Sorry!',
    failedToRefresh: 'There’s no newer photo yet, so here is the last one.',
    today: (time: string) => time,
    taken: (when: string, ago: string) => `This photo is from ${when}, ${ago}.`,
    old: 'This photo is more than an hour old.',
    oldAndUndated: 'This is an older photo, because no new one has come for a while.',
    stillLatest: 'This is still the newest photo.',
    lookNow: 'Look for a newer photo',
    larger: 'Bigger photos (about 2.5 MB each)',
    smaller: 'Smaller photos (about 0.4 MB each)',
    saving: 'Press the button when you want a new photo.',
    notForForecasts:
      'Don’t use it to guess the weather. The city lights at night are painted in, and aren’t real ones.',
  },

  card: {
    details: 'Details',
    follow: 'Follow',
    following: 'Following',
    fillScreen: 'Fill the screen',
    zoomOut: 'Zoom back out',
    taller: 'Make taller',
    shorter: 'Make shorter',
    didYouKnow: 'Did you know?',
    trail:
      'The line on the ground is what it passes over: solid for its next orbit, and dashed for its last.',
    notForNavigation: 'Not for navigation. Data from AvioADSB.',
    routeSource: ' Airline and usual route from adsbdb, which may be out of date.',
    thisSatellite: 'This satellite',
    starIn: (constellation: string) => `Star in ${constellation}`,
    unnamedPlane: 'Plane',
    labels: {
      callsign: 'Callsign',
      airline: 'Airline',
      route: 'Usual route',
      type: 'Type',
      registration: 'Registration',
      altitude: 'Altitude',
      speed: 'Speed',
      heading: 'Heading',
      distance: 'Distance',
      bearing: 'Bearing',
      direction: 'Direction',
      catalogueNumber: 'Catalogue number',
      phase: 'Phase',
      magnitude: 'Magnitude',
      rises: 'Rises',
      sets: 'Sets',
      fromSun: 'From the Sun',
      size: 'Size',
      constellation: 'Constellation',
      brightestStar: 'Brightest named star',
    },
    /** Kid mode leaves out every detail that is not here. */
    kidLabels: {
      airline: 'Airline',
      route: 'Usually flies',
      type: 'Kind of plane',
      altitude: 'How high',
      speed: 'How fast',
      distance: 'How far away',
      direction: 'Where to look',
      phase: 'Its shape',
      rises: 'Comes up',
      sets: 'Goes down',
      size: 'How wide',
      constellation: 'Star pattern',
      brightestStar: 'Brightest star',
    },
    route: (from: string, to: string, via: readonly string[]) =>
      `${from} to ${to}${via.length > 0 ? ` via ${via.join(' and ')}` : ''}`,
    phase: (name: string, percent: number) => `${name}, ${percent}% lit`,
    bearing: (degrees: number, direction: string) => `${degrees}° (${direction})`,
    direction: (degrees: number, direction: string) => `${degrees}° up in the ${direction}`,
    kidDirection: {
      low: (direction: string) => `Low down in the ${direction}`,
      middle: (direction: string) => `Halfway up in the ${direction}`,
      high: (direction: string) => `High up in the ${direction}`,
      top: 'Almost straight up',
    },
    satelliteSpeed: (perSecond: string, perHour: string) => `${perSecond} (${perHour})`,
    across: (size: string) => `${size} across`,
    end: (size: string) => `${size} from end to end`,
    earth: 'The planet you are on.',
    notes: {
      noPlace: 'Choose a place to see where this is in the sky.',
      notOverhead: 'Not overhead at the moment.',
      planesAreLive: 'Planes are live only. Go back to live to see this one.',
      planeGone: 'Gazer no longer hears from this plane.',
      planeGoneOrFar: (range: string) =>
        `Gazer no longer hears from this plane, or it is over ${range} away.`,
      noSatellite: 'Gazer has no data for this satellite.',
      tooFarFromData: 'Hidden, because this time is more than 7 days from its data.',
      visible: 'Overhead, and should be visible.',
      hidden: (reason: string) => `Overhead, but can’t be seen: ${reason}.`,
      onHorizon: 'Right on the horizon now.',
      neverRises: 'Not overhead at the moment. It never rises here.',
      rises: (when: string) => `Not overhead at the moment. Next rise: ${when}.`,
    },
    kidNotes: {
      noPlace: 'Choose a place to see where this is in your sky.',
      notOverhead: 'It isn’t in your sky right now.',
      planesAreLive: 'You can only see planes that are flying now. Press “Back to live”.',
      planeGone: 'This plane has gone quiet.',
      planeGoneOrFar: (_range: string) => 'This plane has flown too far away.',
      noSatellite: 'Gazer doesn’t know where this is.',
      tooFarFromData: 'Gazer doesn’t know where this will be on that day.',
      visible: 'Look up! You should be able to see it.',
      hidden: (reason: string) => `It’s up there now, but you can’t see it. ${reason}.`,
      onHorizon: 'It’s right at the edge of the sky now.',
      neverRises: 'It never comes up where you are.',
      rises: (when: string) => `It isn’t in your sky right now. It comes up: ${when}.`,
    },
  },
  /** The card of a continent, a Country or a Territory. */
  landmark: {
    kinds: { continent: 'Continent', country: 'Country', territory: 'Territory' },
    flag: (name: string) => `Flag: ${name}`,
    loading: 'Loading the facts…',
    failed: 'The facts couldn’t be loaded.',
    storyFailed: 'The story couldn’t be loaded.',
    tryAgain: 'Try again',
    labels: {
      belongsTo: 'Belongs to',
      linkedTo: 'Linked to',
      capital: 'Capital',
      capitals: 'Capitals',
      mainTown: 'Main town',
      continent: 'Continent',
      population: 'Population',
      area: 'Area',
      languages: 'Languages',
      currency: 'Currency',
      timeZones: 'Time zones',
      localTime: 'Local time',
      highest: 'Highest point',
      neighbours: 'Neighbours',
      countries: 'Countries',
      largest: 'Largest Country',
      river: 'Longest river',
    },
    /** Kid mode leaves out every detail that is not here. */
    kidLabels: {
      belongsTo: 'Belongs to',
      linkedTo: 'Goes with',
      capital: 'Capital city',
      capitals: 'Capital cities',
      mainTown: 'Main town',
      continent: 'Continent',
      population: 'People',
      languages: 'People speak',
      localTime: 'Time there',
      neighbours: 'Next door',
      countries: 'Countries',
      largest: 'Biggest country',
      highest: 'Highest place',
    },
    /** What a Capital is for, after its name. */
    roles: {
      official: 'official',
      government: 'seat of government',
      parliament: 'parliament',
      courts: 'highest courts',
      temporary: 'for now',
      unofficial: 'not official',
      unsettled: 'status disputed',
      claimed: 'claimed',
      mainTown: 'main town',
    },
    withNote: (words: string, note: string) => `${words} (${note})`,
    noNeighbours: 'None by land',
    /** How a Territory belongs to its Country. */
    ties: {
      part: 'It is a full part of that Country. It has its own entry because it is so far from the rest.',
      selfGoverning: 'It runs most of its own affairs.',
      territory: 'It is one of that Country’s overseas territories.',
      region: 'It is a special administrative region, with its own money and border controls.',
      crown:
        'It is a Crown Dependency. It is not part of the United Kingdom, which is responsible for its defence.',
      association: 'It governs itself, in free association with that Country.',
    },
    disputed: 'Its status is disputed.',
    rule: 'Gazer calls a land a Country if it is a member or an observer state of the United Nations, and calls any other land a Territory. This follows a public list and takes no side.',
    kidRule:
      'Gazer calls this a Territory because it isn’t on the United Nations’ list of countries.',
    /** Between the two continents that a land is in. */
    andPartly: ', and partly ',
    howMany:
      'Gazer counts seven continents. Some places teach five or six, such as by counting the Americas as one, or Europe and Asia as one.',
    kidHowMany: 'Gazer counts seven continents. Some schools count five or six.',
    yearOf: (amount: string, year: number) => `${amount} (${year})`,
    aboutPeople: (amount: string) => `About ${amount}`,
    timeIn: (time: string, city: string) => `${time} in ${city}`,
    utc: (offset: string) => `UTC${offset}`,
    zones: (amount: number, first: string, last: string) =>
      `${amount} different times, from ${first} to ${last}`,
    heightOf: (name: string, height: string) => `${name}, ${height}`,
  },
  /** What there is to learn about something, under what its card says about it now. */
  learn: {
    title: 'Learn more',
    loading: 'Loading…',
    sources: 'Read more (opens in a new tab):',
    /** The links about stars and constellations. */
    starSources: {
      iauStars: 'IAU: Naming stars',
      iauConstellations: 'IAU: The constellations',
      starTales: 'Ian Ridpath’s Star Tales',
      hyg: 'The HYG star database',
    },
    topics: {
      inside: 'Inside',
      surface: 'On the surface',
      air: 'Its air',
      moons: 'Moons',
      rings: 'Rings',
      missions: 'Who has been',
      look: 'How to see it',
      story: 'Its story',
      work: 'What it does',
      design: 'How it’s built',
      history: 'Its history',
    },
    labels: {
      day: 'One day',
      turn: 'Turns once in',
      year: 'One year',
      month: 'Round the Earth in',
      temperature: 'Average temperature',
      surfaceTemperature: 'Surface temperature',
      gravity: 'Gravity',
      mass: 'Weighs as much as',
      tilt: 'Leans by',
      moons: 'Known moons',
      light: 'Its light takes',
      lap: 'Goes round in',
      laps: 'Laps a day',
      lowest: 'Lowest height',
      highest: 'Highest height',
      orbitTilt: 'Tilt to the equator',
      launched: 'Launched',
      model: 'Model',
      seats: 'Passengers',
      engines: 'Engines',
      firstFlight: 'First of its family flew',
      climb: 'Climbing or coming down',
      designation: 'Also called',
      colour: 'Colour',
      lightYears: 'How far away',
      luminosity: 'Gives off',
      spectrum: 'Spectral type',
      size: 'Kind of star',
      meaning: 'It shows',
      area: 'Covers',
      best: 'Highest in the evening in',
      stars: 'Stars in its lines',
    },
    /** Kid mode leaves out every number that is not here. */
    kidLabels: {
      day: 'One day lasts',
      turn: 'Spins once in',
      year: 'One year lasts',
      month: 'Goes round us in',
      temperature: 'How hot or cold',
      surfaceTemperature: 'How hot',
      moons: 'Moons',
      lap: 'Goes round in',
      launched: 'Went up in',
      model: 'What it is',
      seats: 'Room for',
      colour: 'Colour',
      lightYears: 'How far away',
      meaning: 'It shows',
      best: 'Best time to look',
    },
    hours: (amount: string) => `${amount} hours`,
    minutes: (amount: string) => `${amount} minutes`,
    seconds: (amount: string) => `${amount} seconds`,
    earthDays: (amount: string) => `${amount} Earth days`,
    earthYears: (amount: string) => `${amount} Earth years`,
    hoursAndMinutes: (hours: number, minutes: number) =>
      minutes === 0 ? count(hours, 'hour', 'hours') : `${hours} h ${minutes} min`,
    ofEarths: (amount: string) => `${amount} of the Earth’s`,
    timesEarths: (amount: string) => `${amount} times the Earth’s`,
    earths: (amount: string) => `${amount} Earths`,
    partOfEarth: (percent: string) => `${percent} of the Earth`,
    degrees: (amount: string) => `${amount}°`,
    toReachUs: (time: string) => `${time} to reach us`,
    people: (amount: string) => (amount === '1' ? 'about 1' : `about ${amount}`),
    pilotOnly: 'only the pilot',
    engines: (amount: number, power: 'jets' | 'propellers' | 'propeller' | 'rotor') => {
      if (power === 'jets') return count(amount, 'jet engine', 'jet engines')
      if (power === 'rotor') return `${count(amount, 'engine', 'engines')}, turning a rotor`
      return count(amount, 'propeller', 'propellers')
    },
    climbing: (rate: string) => `Up ${rate} a minute`,
    descending: (rate: string) => `Down ${rate} a minute`,
    level: 'Staying level',
    lightYears: (amount: string) => `about ${amount} light-years`,
    suns: (amount: string) => `about ${amount} times the Sun’s light`,
    partOfSun: (percent: string) => `about ${percent} of the Sun’s light`,
    colours: {
      blue: 'Blue-white, so very hot',
      white: 'White',
      cream: 'Yellow-white',
      yellow: 'Yellow, like the Sun',
      orange: 'Orange',
      red: 'Red, so cool for a star',
    },
    starSizes: {
      supergiant: 'Supergiant',
      brightGiant: 'Bright giant',
      giant: 'Giant',
      subgiant: 'Starting to swell into a giant',
      dwarf: 'In its prime, like the Sun',
    },
    star: {
      light: (year: string) =>
        `The light you see now left it in about ${year}. Looking at a star is looking back in time.`,
      longAgo: (years: string) =>
        `The light you see now left it about ${years} years ago. Looking at a star is looking back in time.`,
      sizes: {
        supergiant:
          'A supergiant is a heavy star near the end of its life. It burns through its fuel in only a few million years, and most explode as supernovas.',
        brightGiant:
          'A bright giant is between a giant and a supergiant. It has used up the hydrogen in its core, and swollen up.',
        giant:
          'A giant is an old star. It has used up the hydrogen in its core, and swollen to many times the width it was. The Sun will do this too, in about 5 billion years.',
        subgiant:
          'It is running out of hydrogen in its core, and has begun to swell. One day it will be a giant.',
        dwarf:
          'It is squeezing hydrogen into helium in its core, as the Sun does. Stars spend most of their lives like this. The hotter they are, the shorter those lives.',
      },
      twinkle:
        'Stars twinkle because their light bends as it comes through moving air. Planets look steadier.',
      kid: [
        'A star is a sun, but so far away that it looks like a dot.',
        'Hot stars look blue. Cooler ones look orange or red.',
      ],
      kidLight: (years: string) =>
        `Its light set off about ${years} years ago, and has only just reached you.`,
    },
    constellation: {
      area: (degrees: string, percent: string) =>
        `${percent} of the sky (${degrees} square degrees)`,
      what: 'A constellation is a pattern that people see from here. Its stars are at very different distances, and most have nothing to do with each other.',
      origins: {
        ptolemy:
          'It is one of the 48 that Ptolemy wrote down in Egypt in about the year 150. Most of those were already ancient.',
        plancius:
          'It was added in the 1590s, when Dutch ships brought back the first good charts of the southern sky, or soon after, by the mapmaker Petrus Plancius.',
        vopel:
          'Its stars were known to Ptolemy, but it was first drawn as a constellation of its own in 1536, by Caspar Vopel.',
        hevelius:
          'Johannes Hevelius, a Polish astronomer, added it in 1687 to fill a gap between older ones.',
        lacaille:
          'It got this form in the 1750s. Nicolas-Louis de Lacaille mapped the southern stars from Cape Town, and named new constellations after the tools of science and art.',
      },
      where: {
        north: 'It is best seen from the north of the world.',
        south: 'It is best seen from the south of the world.',
        both: 'People can see it from almost everywhere on Earth.',
      },
    },
    satellite: {
      orbits: {
        low: 'It is in low Earth orbit, where most satellites are. The nearer to the Earth it is, the faster it has to go so as not to fall.',
        polar:
          'It passes over both poles while the Earth turns below, so it sees all of the Earth in time. Satellites that take pictures often fly like this, to cross each place at the same time of day.',
        middle:
          'It is in medium Earth orbit, about where navigation satellites go. From there, each can see about a third of the Earth.',
        still:
          'It goes round once a day, at the same speed as the Earth turns. So it hardly seems to move in the sky, and a dish on the ground can point at it and never turn.',
        stretched:
          'Its orbit is a long oval. It races past at its lowest, and lingers for hours at its highest.',
        high: 'It is in a high orbit, far above most satellites.',
      },
      kid: 'It moves so fast that it keeps falling round the Earth, and never lands.',
    },
  },

  /** Why something that is Overhead cannot be seen. */
  notVisible: {
    'below-horizon': 'Below the horizon',
    daylight: 'Hidden by daylight',
    twilight: 'Sky too bright',
    'too-faint': 'Too faint to see',
    'not-bright': 'Probably too faint to see',
    'in-shadow': 'In the Earth’s shadow',
  } satisfies Record<NotVisibleReason, string>,
  notVisibleForKids: {
    'below-horizon': 'It’s too low down',
    daylight: 'The sky is too bright in the daytime',
    twilight: 'The sky isn’t dark enough yet',
    'too-faint': 'It doesn’t shine brightly enough',
    'not-bright': 'It probably doesn’t shine brightly enough',
    'in-shadow': 'The Earth is blocking its sunlight',
  } satisfies Record<NotVisibleReason, string>,

  spotting: {
    button: 'I spotted it',
    spotted: (name: string) => `${name} is in your Spotted Log.`,
    again: (name: string, times: number) =>
      `${name} is in your Spotted Log. You’ve spotted it ${times} times.`,
    failed:
      'This wasn’t saved. Your browser’s storage is full or switched off, so Gazer can’t keep your Spotted Log.',
    earned: (badge: string) => `You earned a Badge: ${badge}!`,
  },
  log: {
    title: 'Spotted Log',
    empty: 'Nothing here yet. When something is overhead, open its card and press “I spotted it”.',
    stays:
      'Your log stays on this device and never holds your location. Clearing your browser’s data removes it.',
    spotted: 'What you’ve spotted',
    once: (when: string) => `Spotted ${when}`,
    times: (times: number, when: string) => `Spotted ${times} times, last ${when}`,
    remove: 'Delete',
    removed: (name: string) => `${name} was deleted.`,
    removeFailed: 'This couldn’t be deleted, because your browser’s storage is switched off.',
    typeAndCallsign: (type: string, callsign: string) => `${type}, ${callsign}`,
    unknownType: 'Unknown type',
  },
  badges: {
    title: 'Badges',
    earned: (when: string) => `Earned ${when}`,
    progress: (done: number, target: number) => `${done} of ${target}`,
    count: (earned: number, all: number) => `${earned} of ${all} earned`,
    each: {
      'first-plane': { name: 'First flight', how: 'Spot a plane' },
      'ten-planes': { name: 'Plane spotter', how: 'Spot 10 different planes' },
      'five-types': { name: 'Type collector', how: 'Spot 5 different types of aircraft' },
      helicopter: { name: 'Chopper', how: 'Spot a helicopter' },
      iss: { name: 'Astronaut wave', how: 'Spot the ISS' },
      moon: { name: 'Moon gazer', how: 'Spot the Moon' },
      planets: {
        name: 'Planet hunter',
        how: 'Spot Mercury, Venus, Mars, Jupiter and Saturn',
      },
      constellations: { name: 'Star joiner', how: 'Spot 5 constellations' },
    },
  },

  share: {
    title: 'Share this view',
    intro:
      'Anyone who opens this link sees the same thing in their own sky. The link doesn’t say where you are.',
    landmarkIntro:
      'Anyone who opens this link sees the globe turned to the same place, with its card. The link doesn’t say where you are, or how far away it is.',
    planeWarning:
      'It does name a plane that is near you now. Take the plane’s card off the screen first if you’d rather not share that.',
    link: 'Link',
    copy: 'Copy link',
    send: 'Share',
    copied: 'Copied.',
    copyFailed: 'The link couldn’t be copied. Select it and copy it by hand.',
    needsPlace: (name: string) => `Choose a place to see where ${name} is in your sky.`,
    notOverhead: (name: string) => `${name} isn’t overhead where you are at the time in this link.`,
    noPlanes: 'This version of Gazer doesn’t show planes, so it can’t show the one in this link.',
    planeGone: (name: string) => `${name} is no longer in range, so the link can’t show it.`,
    satelliteGone: 'Gazer has no data for the satellite in this link, so it can’t show it.',
    satelliteTooOld:
      'The time in this link is too far from the satellite’s data, so Gazer can’t show where it is.',
    damaged: 'This link is damaged or too old, so here is the sky as it is now.',
    thisPlane: 'The plane in this link',
    landmarkLoading: 'Finding the city in this link…',
    landmarkGone:
      'The city in this link is no longer in Gazer’s list, so here is the sky as it is now.',
    citiesFailed:
      'The list of cities couldn’t be loaded, so Gazer can’t show the one in this link. Check your connection, and open the link again.',
  },

  update: {
    ready: 'A new version of Gazer is ready.',
    use: 'Update now',
    later: 'Later',
  },

  /** The quiz about Countries and their Capitals. */
  quiz: {
    title: 'Quiz',
    close: 'Close the quiz',
    closeRound: 'Leave this round and close the quiz',
    whichKind: 'What do you want to play?',
    whichArea: 'Where?',
    kinds: {
      find: {
        name: 'Find it',
        what: 'Tap the country that is named. You need to be able to see the globe.',
        kid: 'Tap the country on the globe. You need to see the globe for this one.',
      },
      name: {
        name: 'Name it',
        what: 'A country lights up. Choose its name.',
        kid: 'A country lights up. What is it called?',
      },
      capitals: {
        name: 'Capitals',
        what: 'Choose the capital of a country.',
        kid: 'Pick each country’s capital city.',
      },
    },
    areas: {
      world: 'The whole world',
      africa: 'Africa',
      asia: 'Asia',
      europe: 'Europe',
      'north-america': 'North America',
      oceania: 'Oceania',
      'south-america': 'South America',
    },
    best: (score: number) => `Best: ${score} of 10`,
    clear: 'Clear best scores',
    cleared: 'Your best scores are gone.',
    clearFailed: 'Your browser didn’t let Gazer clear them.',
    loading: 'Loading…',
    failed: 'The countries couldn’t be loaded. Check your connection.',
    tryAgain: 'Try again',
    start: 'Start',
    progress: (question: number, questions: number) => `Question ${question} of ${questions}`,
    scoreSoFar: (score: number) => `${score} right`,
    ask: {
      find: (name: string) => `Where is ${inSentence(name)}?`,
      name: () => 'Which country is lit up?',
      capitals: (name: string) => `What is the capital of ${inSentence(name)}?`,
    },
    howToFind:
      'Tap it on the globe. With a keyboard, turn the globe with the arrow keys and press Enter when it’s in the middle.',
    /** What a country is like, for whoever cannot see it lit up. */
    clue: {
      where: (continent: string, areaKm2: number) =>
        `It’s a ${areaKm2 < 1_000 ? 'tiny' : areaKm2 < 50_000 ? 'small' : areaKm2 < 1_000_000 ? 'medium-sized' : 'very large'} country in ${continent}.`,
      borders: (names: readonly string[], others: number) =>
        `On land, it borders ${joinWords(others > 0 ? [...names.map(inSentence), others === 1 ? 'one with a name like its own' : 'others with names like its own'] : names.map(inSentence))}.`,
      secretBorders: 'On land, it borders only a country with a name like its own.',
      noBorders: 'It has no neighbours on land.',
    },
    right: 'Right!',
    rightAnswer: 'Right answer',
    yourAnswer: 'Your answer',
    wrong: {
      find: (given: string, right: string) =>
        `Not quite. That is ${inSentence(given)}. Here is ${inSentence(right)}.`,
      name: (_: string, right: string) => `Not quite. It’s ${inSentence(right)}.`,
      capitals: (_: string, right: string) => `Not quite. ${right}`,
    },
    capitalsOf: (country: string, capitals: readonly string[]) =>
      capitals.length > 1
        ? `The capitals of ${inSentence(country)} are ${joinWords(capitals)}.`
        : `The capital of ${inSentence(country)} is ${joinWords(capitals)}.`,
    /** Something short to remember a country by. */
    fact: {
      people: (amount: string) => `About ${amount} people live there.`,
      highest: (name: string, height: string) => `Its highest point is ${name}, at ${height}.`,
    },
    isSea: 'No country there. Have another try.',
    isTerritory: (name: string) =>
      `That is ${inSentence(name)}, which isn’t one of the countries in the quiz. Have another try.`,
    next: 'Next question',
    seeScore: 'See your score',
    leave: 'Leave this round',
    chooseAnother: 'Choose another quiz',
    about: (kind: string, area: string) => `${kind}: ${area}`,
    score: (score: number, questions: number) => `You got ${score} of ${questions} right`,
    newBest: 'That’s a new best score!',
    notKept: 'That’s your best yet, but this browser can’t keep scores.',
    bestSoFar: (score: number) => `Your best is ${score} of 10.`,
    playAgain: 'Play again',
    allRight: 'You didn’t miss any.',
    missed: 'Read about the ones you missed',
    join: (names: readonly string[]) => joinWords(names),
  },

  tour: {
    name: 'Tour',
    step: (step: number, steps: number) => `Step ${step} of ${steps}`,
    next: 'Next',
    back: 'Back',
    skip: 'Skip the tour',
    finish: 'Start looking',
    place: {
      title: 'First, where are you?',
      set: (name: string) => `You’re looking from ${name}.`,
    },
    point: {
      title: 'Point at the sky',
      body: 'Drag the sky to look around, or press the arrow keys. Pinch, scroll, or press plus or minus, to zoom.',
      phone:
        'You can also hold up your phone, and Gazer shows what’s behind it. It needs your phone’s motion sensors, so your phone may ask you first.',
      phoneOn: 'It’s on. You can switch it off with “Stop pointing”.',
    },
    tap: {
      title: 'Tap anything to see what it is',
      body: (hasPlanes: boolean) =>
        `Tap a ${hasPlanes ? 'plane, a ' : ''}planet or a satellite to fly to it, or a constellation to fill the screen with it. Its card says what it is and where to look.`,
      windows:
        'With room to spare, you can drag any window by its title and resize it by its edges. Zoom out to go on from the sky to the globe, and to the planets.',
      globe: 'On the globe, tap a country to read about it, or press “Quiz” to test what you know.',
      again: 'Play it again',
      keyboard:
        'With a keyboard, turn until it’s in the middle and press Enter, or find it by name with “Search”. “What’s overhead”, in the menu, lists everything as text.',
      spot: 'When you’ve seen it for real, press “I spotted it” to put it in your Spotted Log and earn Badges.',
    },
  },
}
