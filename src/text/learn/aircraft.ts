import type { AircraftShape } from '../../data/aircraft/aircraft-shape.ts'

/** What powers it. The words for each are in `en.ts`. */
export type Power = 'jets' | 'propellers' | 'propeller' | 'rotor'

export interface AircraftType {
  /** Its maker and name, such as "Airbus A320". */
  name: string
  /** About how many passengers it usually has room for. */
  seats: string
  engines: number
  power: Power
  /** The year in which the first of its family flew. */
  firstFlight: number
}

/** ICAO's code, the name, the seats, the engines and the first flight. */
const TYPES = `
A19N|Airbus A319neo|120–150|2 jets|2017
A20N|Airbus A320neo|150–180|2 jets|2014
A21N|Airbus A321neo|180–240|2 jets|2016
A306|Airbus A300-600|270|2 jets|1983
A310|Airbus A310|220|2 jets|1982
A318|Airbus A318|110–130|2 jets|2002
A319|Airbus A319|120–150|2 jets|1995
A320|Airbus A320|150–180|2 jets|1987
A321|Airbus A321|185–230|2 jets|1993
A332|Airbus A330-200|250|2 jets|1997
A333|Airbus A330-300|300|2 jets|1992
A338|Airbus A330-800neo|250|2 jets|2018
A339|Airbus A330-900neo|300|2 jets|2017
A343|Airbus A340-300|295|4 jets|1991
A346|Airbus A340-600|380|4 jets|2001
A359|Airbus A350-900|300–350|2 jets|2013
A35K|Airbus A350-1000|350–410|2 jets|2016
A388|Airbus A380|500–550|4 jets|2005
BCS1|Airbus A220-100|100–130|2 jets|2013
BCS3|Airbus A220-300|130–150|2 jets|2015
B37M|Boeing 737 MAX 7|140–150|2 jets|2018
B38M|Boeing 737 MAX 8|160–190|2 jets|2016
B39M|Boeing 737 MAX 9|180–200|2 jets|2017
B733|Boeing 737-300|130–140|2 jets|1984
B734|Boeing 737-400|150–170|2 jets|1988
B735|Boeing 737-500|110–130|2 jets|1989
B736|Boeing 737-600|110–130|2 jets|1998
B737|Boeing 737-700|130–140|2 jets|1997
B738|Boeing 737-800|160–189|2 jets|1997
B739|Boeing 737-900|180–190|2 jets|2000
B744|Boeing 747-400|400|4 jets|1988
B748|Boeing 747-8|400–460|4 jets|2010
B752|Boeing 757-200|200|2 jets|1982
B753|Boeing 757-300|240|2 jets|1998
B762|Boeing 767-200|210|2 jets|1981
B763|Boeing 767-300|260|2 jets|1986
B764|Boeing 767-400|290|2 jets|1999
B772|Boeing 777-200|310|2 jets|1994
B77L|Boeing 777-200LR or 777F|310|2 jets|2005
B773|Boeing 777-300|370|2 jets|1997
B77W|Boeing 777-300ER|350–390|2 jets|2003
B788|Boeing 787-8 Dreamliner|240|2 jets|2009
B789|Boeing 787-9 Dreamliner|290|2 jets|2013
B78X|Boeing 787-10 Dreamliner|330|2 jets|2017
B712|Boeing 717|110|2 jets|1998
MD11|McDonnell Douglas MD-11|300|3 jets|1990
C919|COMAC C919|160–190|2 jets|2017
AT43|ATR 42|40–50|2 props|1984
AT45|ATR 42-500|40–50|2 props|1994
AT72|ATR 72|65–75|2 props|1988
AT75|ATR 72-500|65–75|2 props|1996
AT76|ATR 72-600|70–78|2 props|2009
DH8A|De Havilland Canada Dash 8-100|37|2 props|1983
DH8C|De Havilland Canada Dash 8-300|50–56|2 props|1987
DH8D|De Havilland Canada Dash 8-400|70–80|2 props|1998
CRJ2|Bombardier CRJ200|50|2 jets|1991
CRJ7|Bombardier CRJ700|65–75|2 jets|1999
CRJ9|Bombardier CRJ900|75–90|2 jets|2001
CRJX|Bombardier CRJ1000|100|2 jets|2008
E135|Embraer ERJ 135|37|2 jets|1998
E145|Embraer ERJ 145|50|2 jets|1995
E170|Embraer 170|65–75|2 jets|2002
E75L|Embraer 175|75–85|2 jets|2003
E75S|Embraer 175|75–85|2 jets|2003
E190|Embraer 190|95–110|2 jets|2004
E195|Embraer 195|110–120|2 jets|2004
E290|Embraer E190-E2|95–110|2 jets|2016
E295|Embraer E195-E2|120–145|2 jets|2017
F70|Fokker 70|75|2 jets|1993
F100|Fokker 100|100|2 jets|1986
RJ85|Avro RJ85|85–100|4 jets|1992
SF34|Saab 340|33–37|2 props|1983
SB20|Saab 2000|50|2 props|1992
JS41|British Aerospace Jetstream 41|29|2 props|1991
D328|Dornier 328|30–33|2 props|1991
SU95|Sukhoi Superjet 100|90–100|2 jets|2008
C25A|Cessna Citation CJ2|6–8|2 jets|1999
C25B|Cessna Citation CJ3|6–9|2 jets|2003
C25C|Cessna Citation CJ4|8–10|2 jets|2008
C510|Cessna Citation Mustang|4–5|2 jets|2005
C525|Cessna CitationJet|5–7|2 jets|1991
C56X|Cessna Citation Excel|8–9|2 jets|1996
C68A|Cessna Citation Latitude|9|2 jets|2014
C700|Cessna Citation Longitude|8–12|2 jets|2016
C750|Cessna Citation X|8–12|2 jets|1993
CL30|Bombardier Challenger 300|8–10|2 jets|2001
CL35|Bombardier Challenger 350|8–10|2 jets|2013
CL60|Bombardier Challenger 600 series|10–12|2 jets|1978
GLEX|Bombardier Global Express|12–19|2 jets|1996
GL5T|Bombardier Global 5000|12–16|2 jets|2003
GL7T|Bombardier Global 7500|14–19|2 jets|2016
GLF4|Gulfstream IV|12–19|2 jets|1985
GLF5|Gulfstream V or G550|12–19|2 jets|1995
GLF6|Gulfstream G650|11–19|2 jets|2009
E55P|Embraer Phenom 300|6–10|2 jets|2008
E50P|Embraer Phenom 100|4–7|2 jets|2007
E35L|Embraer Legacy 600|13–14|2 jets|2001
F2TH|Dassault Falcon 2000|8–10|2 jets|1993
F900|Dassault Falcon 900|12–14|3 jets|1984
FA7X|Dassault Falcon 7X|12–16|3 jets|2005
FA8X|Dassault Falcon 8X|12–16|3 jets|2015
H25B|Hawker 800|8–13|2 jets|1983
LJ45|Learjet 45|8–9|2 jets|1995
PC24|Pilatus PC-24|6–10|2 jets|2015
HDJT|HondaJet|5–6|2 jets|2003
SF50|Cirrus Vision Jet|5–7|1 jet|2008
PC12|Pilatus PC-12|6–9|1 prop|1991
TBM9|Daher TBM 900 series|5|1 prop|1988
TBM7|Socata TBM 700|5|1 prop|1988
B350|Beechcraft King Air 350|8–11|2 props|1988
BE20|Beechcraft Super King Air 200|7–13|2 props|1972
BE9L|Beechcraft King Air 90|6–8|2 props|1964
B190|Beechcraft 1900|19|2 props|1982
DHC6|De Havilland Canada Twin Otter|19|2 props|1965
BN2P|Britten-Norman Islander|9|2 props|1965
C208|Cessna Caravan|9–13|1 prop|1982
P180|Piaggio P.180 Avanti|6–9|2 props|1986
C150|Cessna 150|1|1 prop|1957
C152|Cessna 152|1|1 prop|1977
C172|Cessna 172 Skyhawk|3|1 prop|1955
C182|Cessna 182 Skylane|3|1 prop|1956
C206|Cessna 206|5|1 prop|1962
P28A|Piper PA-28 Cherokee|3|1 prop|1960
PA34|Piper Seneca|5|2 props|1967
PA46|Piper Malibu|5|1 prop|1979
PA18|Piper Super Cub|1|1 prop|1949
SR20|Cirrus SR20|3–4|1 prop|1995
SR22|Cirrus SR22|3–4|1 prop|2000
DA40|Diamond DA40|3|1 prop|1997
DA42|Diamond DA42|3|2 props|2002
DR40|Robin DR400|3|1 prop|1972
SPIT|Supermarine Spitfire|0|1 prop|1936
C130|Lockheed C-130 Hercules|90|4 props|1954
C30J|Lockheed Martin C-130J Super Hercules|90|4 props|1996
C17|Boeing C-17 Globemaster III|100|4 jets|1991
A400|Airbus A400M Atlas|116|4 props|2009
K35R|Boeing KC-135 Stratotanker|37|4 jets|1956
P8|Boeing P-8 Poseidon|9|2 jets|2009
A124|Antonov An-124 Ruslan|88|4 jets|1982
A109|Leonardo AW109|6–7|2 rotor|1971
A139|Leonardo AW139|12–15|2 rotor|2001
A169|Leonardo AW169|8–10|2 rotor|2012
A189|Leonardo AW189|16–19|2 rotor|2011
AS50|Airbus AS350 Écureuil|5|1 rotor|1974
B06|Bell 206 JetRanger|4|1 rotor|1962
B407|Bell 407|6|1 rotor|1995
B429|Bell 429|7|2 rotor|2007
EC20|Airbus EC120 Colibri|4|1 rotor|1995
EC30|Airbus H130|7|1 rotor|1999
EC35|Airbus H135|7|2 rotor|1994
EC45|Airbus H145|8–10|2 rotor|1999
EC55|Airbus H155|12–13|2 rotor|1997
EC75|Airbus H175|16–18|2 rotor|2009
H60|Sikorsky UH-60 Black Hawk|11|2 rotor|1974
H47|Boeing CH-47 Chinook|33–55|2 rotor|1961
R22|Robinson R22|1|1 rotor|1975
R44|Robinson R44|3|1 rotor|1990
R66|Robinson R66|4|1 rotor|2007
S76|Sikorsky S-76|12|2 rotor|1977
S92|Sikorsky S-92|19|2 rotor|1998
`

const POWERS: Readonly<Record<string, Power>> = {
  jet: 'jets',
  jets: 'jets',
  prop: 'propeller',
  props: 'propellers',
  rotor: 'rotor',
}

/** The types that are seen most, by ICAO's code. */
export const AIRCRAFT_TYPES: ReadonlyMap<string, AircraftType> = new Map(
  TYPES.trim()
    .split('\n')
    .map((line) => {
      const [code = '', name = '', seats = '', engines = '', firstFlight = ''] = line.split('|')
      const [amount = '', power = ''] = engines.split(' ')
      return [
        code,
        {
          name,
          seats,
          engines: Number(amount),
          power: POWERS[power] ?? 'jets',
          firstFlight: Number(firstFlight),
        },
      ]
    }),
)

/** What each shape of aircraft is for, for any type. */
export const SHAPE_NOTES: Readonly<Record<AircraftShape, { standard: string; kid: string }>> = {
  narrowbody: {
    standard:
      'This is a narrow-body airliner, with one aisle and usually six seats across. Planes like it make most of the world’s flights, on trips of up to about six hours.',
    kid: 'This plane carries people on holiday, or to work. It has one aisle down the middle.',
  },
  widebody: {
    standard:
      'This is a wide-body aircraft, with two aisles. It is built for long flights across oceans, and carries a lot of cargo under the passengers. Some carry nothing else.',
    kid: 'This is a really big plane. It can fly right across an ocean.',
  },
  regional: {
    standard:
      'This is a small airliner or a business jet. Airliners of this size link smaller towns, and business jets take a few people wherever they need to go.',
    kid: 'This is a small jet or airliner. It takes people on shorter trips.',
  },
  light: {
    standard:
      'This is a light aircraft. People use them to learn to fly, for fun, for short trips, and to reach places with only a short or grassy runway.',
    kid: 'This is a little plane. People learn to fly in planes like this.',
  },
  helicopter: {
    standard:
      'This is a helicopter. Its spinning blades are thin wings, so it can hover, and land almost anywhere. Many are air ambulances, or work for the police or a coastguard.',
    kid: 'This is a helicopter. It can stop in the air, and land without a runway.',
  },
  generic: {
    standard:
      'This aircraft has not said what type it is, or Gazer does not know the type. Aircraft send out their position, height and speed about twice a second, and anyone nearby can pick that up.',
    kid: 'This is a flying machine, but Gazer doesn’t know what kind.',
  },
}

/** How it works, for anything that flies. */
export const FLIGHT_NOTES = {
  cruise:
    'It is high up, where the air is thin and there is less to push through. Most airliners cruise at this height, above nearly all of the weather.',
  climb: 'It is climbing, so it probably took off not long ago.',
  descend: 'It is coming down, so it may land soon.',
  contrail:
    'If you see a white trail behind it, that is ice. Water in the exhaust freezes in the cold air.',
  kid: 'If you see a white line behind it, that’s ice, not smoke.',
} as const
