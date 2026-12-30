# Gazer

Gazer shows what is in the sky above a chosen place at a chosen time: aircraft, satellites, the sun, moon, planets, stars and constellations.

## Language

### The sky

**Observer**:
The place and time the sky is drawn for.
_Avoid_: User location, viewer, camera

**Sky Object**:
Anything in the sky that can be tapped to identify it.
_Avoid_: Target, entity, item

**Aircraft**:
A Sky Object flying in the atmosphere, reported by a live feed. The app itself says "plane".
_Avoid_: Flight (that is a journey, not the machine)

**Overhead**:
Above the Observer's horizon, whether or not it can be seen.
_Avoid_: Visible, up, in view

**Visible**:
Overhead and able to be seen with the naked eye now, given daylight, brightness and the Earth's shadow. Cloud is ignored.
_Avoid_: Overhead, on screen

### Satellites

**Bright List**:
The short list of satellites bright enough to be seen with the naked eye.
_Avoid_: Curated set, shortlist, popular satellites

**Visible Pass**:
One crossing of the Observer's sky by a sunlit satellite, in a dark sky, that peaks at least 10 degrees above the horizon.
_Avoid_: Flyover, pass (when it may not be seen)

**Ground Track**:
The line on the Earth's surface that a satellite passes straight over.
_Avoid_: Ground path, footprint

**Onboard Camera**:
A camera on a satellite or space station whose current view Gazer can show, as video or as its latest picture.
_Avoid_: Live feed, live stream, webcam

### Time

**Live**:
The clock state in which the Observer's time is the present and moves with it.
_Avoid_: Real time, now mode

**Scrubbed**:
The clock state in which the Observer's time is paused, moved or sped up away from the present.
_Avoid_: Time travel, simulated, historical

### Location

**Grid Square**:
A square of the Earth's surface about 25 km wide that stands in for the Observer's exact position outside the device.
_Avoid_: Cell, tile, rounded location

### The Earth

**Landmark**:
A continent, Country, Territory or City that can be picked out on the globe to learn about it. It is not a Sky Object.
_Avoid_: Place (that is where the Observer is), region, feature

**Country**:
A member or observer state of the United Nations.
_Avoid_: Nation, state

**Territory**:
A land with its own entry on the globe that is not a Country, because it belongs to one or because its status is disputed.
_Avoid_: Dependency, colony

**City**:
Any city or town in Gazer's list, whatever its size.
_Avoid_: Town, settlement

**Capital**:
A City that is a seat of government of a Country or Territory. A few Countries have more than one.
_Avoid_: Main city, largest city

### Collecting

**Spotted Log**:
A person's own record, kept on their device, of the Sky Objects they have spotted.
_Avoid_: Collection, history, favourites

**Badge**:
An award for reaching a set target in the Spotted Log.
_Avoid_: Achievement, trophy, medal
