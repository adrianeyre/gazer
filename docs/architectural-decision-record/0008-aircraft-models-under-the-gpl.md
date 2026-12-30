# Show aircraft close up with models under the GPL

Tapping an aircraft flies to a detailed 3D model of its type, in the Object Detail View. The models are the ones that Flightradar24 publishes, which are under the GNU General Public Licence, version 2. The rest of Gazer stays under the MIT licence.

Nobody publishes a free model of each single aircraft in its airline's colours. So the card says whether the model is of that type, of one much like it, or only of a common plane, and links to photographs of the real aircraft by its registration.

## Considered Options

- **Flightradar24's models (GPL 2):** 39 types that cover most airliners, made for this purpose, all in one style and with plain paint. Chosen.
- **Models from sites such as Sketchfab:** some have airline colours, but each has its own author, terms and quality, many are for personal use only, and the colours belong to the airlines.
- **Shapes drawn by code, as for some satellites:** free of other terms, but not what "real" or "high quality" means.
- **Photographs in the card:** the free sources need a key or forbid copies, so Gazer links to them instead.

## Consequences

- The models are data that the site loads, and not part of its program. They keep their own licence, which `src/data/detail/aircraft/LICENSE.txt` and `aircraft-models-licence.txt` on the site hold. `scripts/convert-aircraft.sh` is what turns the originals into these files, so anyone can make them again.
- Whoever copies the models from Gazer has to follow the GPL for them. Whoever wants only MIT terms can delete the folder, and planes then say that no model could be loaded.
- They add 11 MB to the repository and to each deploy. A visitor downloads one, of about 0.1 to 0.6 MB, only when they fly to a plane.
- The public site has no planes yet, so nobody sees them there until it does ([ADR-0007](0007-fetch-live-data-in-the-browser.md)).
