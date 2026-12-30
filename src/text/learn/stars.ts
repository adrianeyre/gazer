/**
 * What is worth knowing about each star with a name, and where the name comes from. The names are
 * those that the International Astronomical Union has approved, and most came into English from
 * medieval Arabic. The numbers on a card come from the star catalogue instead.
 */
export const STAR_NOTES: Readonly<Record<string, string>> = {
  Sirius:
    'The brightest star in the night sky, mostly because it is so near. Its name is Greek for “scorching”. A white dwarf as small as the Earth circles it.',
  Canopus:
    'The second brightest star in the night sky, and a giant far larger than the Sun. Spacecraft steer by it, because it is bright and far from the Sun’s path.',
  Arcturus:
    'An orange giant, and the brightest star north of the equator. Its name is Greek for “guardian of the bear”. Follow the curve of the Plough’s handle to find it.',
  'Rigil Kentaurus':
    'Also called Alpha Centauri A. It is much like the Sun, and part of the nearest group of stars to us. The name is Arabic for “the centaur’s foot”.',
  Vega: 'It was the pole star about 14,000 years ago, and will be again. Its name comes from Arabic for “swooping eagle”. It spins so fast that it bulges in the middle.',
  Capella:
    'It looks like one yellow star, but it is four: two giants close together, and two faint red dwarfs. Its name is Latin for “little she-goat”.',
  Rigel:
    'A blue supergiant that gives off tens of thousands of times as much light as the Sun. Its name comes from Arabic for “foot”, as it marks the foot of Orion.',
  Procyon:
    'One of the nearest bright stars. Its name is Greek for “before the dog”, because it rises just ahead of Sirius, the Dog Star. It has a white dwarf beside it.',
  Achernar:
    'It spins so fast that it is at least a third wider across its middle than from pole to pole. The name is Arabic for “end of the river”.',
  Betelgeuse:
    'A red supergiant so large that it would swallow the Earth’s orbit. Within the next 100,000 years or so it will explode as a supernova, bright enough to see by day.',
  Hadar:
    'Three hot blue stars that look like one. With Rigil Kentaurus, it points the way to the Southern Cross.',
  Altair:
    'One of the nearest stars that we can see. It turns once in about 9 hours, where the Sun takes 25 days. The name comes from Arabic for “flying eagle”.',
  Acrux:
    'The brightest star of the Southern Cross, and the foot of it. A small telescope splits it in two. The flags of Australia and New Zealand both show it.',
  Aldebaran:
    'An orange giant that marks the eye of the bull. Its name is Arabic for “the follower”, because it follows the Pleiades across the sky.',
  Spica:
    'Two hot stars that circle each other in four days, so close that they pull each other into egg shapes. Its name is Latin for an ear of wheat.',
  Antares:
    'A red supergiant that marks the scorpion’s heart. Its name is Greek for “rival of Mars”, because it is nearly the same colour.',
  Pollux:
    'The nearest giant star to us. It has a planet larger than Jupiter, called Thestias. In the story, Pollux was the twin who could not die.',
  Fomalhaut:
    'A young star with wide belts of dust around it. The name is Arabic for “the mouth of the fish”. There are few other bright stars near it.',
  Mimosa:
    'The second brightest star of the Southern Cross. It is hot and blue, and swells and shrinks a little every few hours.',
  Deneb:
    'One of the farthest stars that is easy to see, so it must be enormously bright. The name is Arabic for “tail”: it is the tail of the swan.',
  Toliman:
    'Also called Alpha Centauri B. It is a little smaller and more orange than the Sun, and it and Rigil Kentaurus go round each other in 80 years.',
  Regulus:
    'The heart of the lion. Its name is Latin for “little king”. The Moon often passes close to it, and sometimes covers it.',
  Adhara:
    'A hot blue star. Nearly 5 million years ago, it was much nearer, and the brightest star in our sky.',
  Castor:
    'It looks like one star, but there are six: three pairs, all going round each other. In the story, Castor was the twin who could die.',
  Gacrux: 'A red giant at the top of the Southern Cross. It is the nearest star of its kind to us.',
  Shaula: 'The sting at the end of the scorpion’s tail. The name is Arabic for “the raised tail”.',
  Bellatrix: 'The left shoulder of Orion. Its name is Latin for “female warrior”.',
  Elnath: 'The tip of the bull’s northern horn. The name is Arabic for “the butting one”.',
  Miaplacidus:
    'The second brightest star in the keel of the ship Argo. The name may mean “calm waters”.',
  Alnilam:
    'The middle star of Orion’s Belt. It is much farther away than the other two, so it must be far brighter. The name is Arabic for “string of pearls”.',
  Alnair: 'The brightest star of the crane. The name is Arabic for “the bright one”.',
  Alnitak:
    'The eastern star of Orion’s Belt. The Horsehead Nebula is just below it. The name is Arabic for “the belt”.',
  Alioth: 'The brightest star of the Plough, in the handle, next to the bowl.',
  Mirfak:
    'A yellow-white supergiant in a loose cluster of stars that looks lovely in binoculars. The name is Arabic for “elbow”.',
  'Kaus Australis':
    'The brightest star of the archer, at the bottom of his bow. The name mixes Arabic for “bow” with Latin for “southern”.',
  Dubhe:
    'One of the two “pointers” of the Plough. Follow the line from Merak through Dubhe to find Polaris. The name is Arabic for “bear”.',
  Wezen:
    'A yellow supergiant about 200 times as wide as the Sun. It looks modest only because it is so far away.',
  Alkaid:
    'The end of the Plough’s handle. The name is Arabic for “the leader”. Unlike most of the Plough, it is not moving along with the others.',
  Avior:
    'A pair of stars, one orange and one blue. The Royal Air Force named it in the 1930s, for navigators to use.',
  Sargas:
    'A yellow-white giant in the scorpion’s tail. The name is Sumerian, and thousands of years old.',
  Menkalinan:
    'Two stars alike that pass in front of each other every four days. The name is Arabic for “shoulder of the charioteer”.',
  Atria:
    'An orange giant, and the brightest corner of the Southern Triangle. Its name is short for Alpha Trianguli Australis.',
  Alhena: 'It marks the foot of Pollux. The name comes from Arabic for a brand on a camel’s neck.',
  Alsephina:
    'A group of stars in the sails of the ship Argo. The name comes from Arabic for “the ship”.',
  Peacock:
    'The brightest star of the peacock. The Royal Air Force named it in the 1930s, for navigators to use.',
  Polaris:
    'The North Star. It is almost straight above the north pole, so it hardly moves all night, and shows which way is north. How high it is tells you your latitude.',
  Mirzam:
    'It rises just before Sirius. The name is Arabic for “the herald”, as if it announced the brighter star.',
  Alphard:
    'The heart of the water snake. The name is Arabic for “the solitary one”, as there is nothing bright nearby.',
  Hamal:
    'The head of the ram. More than 2,000 years ago, the Sun was near here on the first day of spring.',
  Algieba: 'A fine pair of golden giants, in the lion’s mane. A small telescope splits them.',
  Diphda:
    'An orange giant, and the brightest star of the sea monster. The name is Arabic for “frog”.',
  Nunki:
    'The top of the Teapot’s handle, in Sagittarius. The name is Babylonian, and one of the oldest still in use.',
  Menkent: 'An orange giant on the centaur’s shoulder, and one of the nearest giants to us.',
  Alpheratz:
    'Andromeda’s head, and also a corner of the Square of Pegasus. The name is Arabic for “the horse”.',
  Mirach:
    'A red giant in Andromeda’s waist. Start here to find the Andromeda Galaxy, the farthest thing you can see with your eyes alone.',
  Saiph:
    'Orion’s right knee. It is about as hot and bright as Rigel, but looks dimmer because more of its light is ultraviolet.',
  Kochab:
    'An orange giant in the bowl of the Little Dipper. About 3,000 years ago it was the nearest bright star to the pole.',
  Tiaki:
    'A large, cool red giant in the crane. The name comes from the Tuamotu islands in the Pacific.',
  Rasalhague: 'The head of the man who holds the snake. The name is Arabic for exactly that.',
  Algol:
    'The Demon Star. Every 2.87 days it dims for a few hours, as a fainter star passes in front. It marks the head of Medusa.',
  Almach:
    'One of the finest double stars: gold and blue, in a small telescope. It marks Andromeda’s foot.',
  Denebola:
    'The tail of the lion, which is what the name means in Arabic. A disc of dust goes round it.',
  Tiansi:
    'The middle of the W of Cassiopeia. It spins so fast that it throws off gas, and its brightness changes without warning. The name is Chinese for “four heavenly horses”.',
  Naos: 'One of the hottest stars you can see without a telescope: its surface is about seven times as hot as the Sun’s. Its name is Greek for “ship”.',
  Aspidiske:
    'A white supergiant in the keel of the ship Argo. The name is Greek for “little shield”.',
  Alphecca:
    'The jewel of the Northern Crown. It dims slightly every 17 days, as a fainter star passes in front.',
  Suhail: 'An orange supergiant in the sails of the ship Argo.',
  Mizar:
    'The middle of the Plough’s handle. If your eyes are good, you can see fainter Alcor beside it. It was the first double star that anyone found with a telescope, in the 1600s.',
  Sadr: 'The middle of the Northern Cross, and the breast of the swan. A huge glowing cloud of gas lies around it.',
  Schedar: 'An orange giant at the bottom of the W of Cassiopeia. The name is Arabic for “breast”.',
  Eltanin:
    'The dragon’s head. In the 1720s, James Bradley watched it to measure its distance, and found proof that the Earth moves instead.',
  Mintaka:
    'The western star of Orion’s Belt. It is almost exactly above the equator, so it rises due east and sets due west wherever you are.',
  Caph: 'One end of the W of Cassiopeia. It is wider at its middle than at its poles, because it spins so fast.',
  Dschubba:
    'The forehead of the scorpion. In 2000 it suddenly grew brighter, and it has kept changing since.',
  Larawag:
    'An orange giant in the scorpion’s back. The name comes from the Wardaman people of northern Australia.',
  Uridim: 'The brightest star of the wolf. The name is Babylonian for “mad dog”.',
  Merak:
    'One of the two “pointers” of the Plough. Follow the line from here through Dubhe to find Polaris.',
  Izar: 'An orange star and a blue one, very close together. It is so pretty in a telescope that it was once called Pulcherrima, “the loveliest”.',
  Enif: 'An orange supergiant on the nose of the winged horse, which is what its name means in Arabic.',
  Ankaa:
    'An orange giant, and the brightest star of the phoenix. The name is Arabic for that bird.',
  Phecda:
    'A corner of the Plough’s bowl. The name is Arabic for “thigh”, as the Plough is part of a bear.',
  Sabik: 'Two white stars that take 88 years to go round each other.',
  Scheat:
    'A red giant at a corner of the Square of Pegasus. It is about 100 times as wide as the Sun.',
  Aludra:
    'A blue supergiant in the dog’s tail. It is one of the farthest stars that are easy to see.',
  Alderamin: 'The brightest star of Cepheus. In about 5,500 years, it will be the pole star.',
  Markeb:
    'A pair of hot stars, and a corner of the False Cross, which people sometimes mistake for the Southern Cross.',
  Aljanah: 'An orange giant in the swan’s wing, which is what the name means in Arabic.',
  Markab: 'A corner of the Square of Pegasus. The name is Arabic for “saddle”.',
  Menkar: 'A red giant in the jaws of the sea monster. The name is Arabic for “nostril”.',
  Leepwal:
    'A close pair of hot blue stars in the centaur. They go round each other every eight days.',
  Zosma:
    'The lion’s hip. It is a white star that spins fast, and will not live as long as the Sun.',
  Acrab: 'One of the scorpion’s claws. It looks like one star, but there are at least six.',
  Arneb:
    'The brightest star of the hare, which is what the name means in Arabic. It is an old supergiant, very far away.',
  Gienah: 'The brightest star of the crow. The name is Arabic for “wing”.',
  Ascella:
    'A close pair of white stars at the bottom of the Teapot’s handle. The name is Latin for “armpit”.',
  Zubeneschamali:
    'Some people see it as green, which no other star seems to be. The name is Arabic for “northern claw”: these stars were once part of the scorpion.',
  Unukalhai: 'An orange giant at the neck of the snake, which is what the name means in Arabic.',
  Sheratan:
    'A white star in the ram’s horns. It has a fainter star going round it, in a very stretched orbit.',
  Phact: 'The brightest star of the dove. It is hot and blue, and spins fast.',
  Mahasim:
    'A magnetic star in Auriga, with odd patches on it, rich in silicon. The name is Arabic for “wrist”.',
}
