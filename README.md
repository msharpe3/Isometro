# Isometro
Interactive Subway Map

A New York subway app built around Grand Central-42 St, with a 3D view of Midtown.

- **Station**: your station from above, the next trains each way, every exit, and what's around it.
- **Street**: street level at any exit in Midtown (about 30th to 61st St), with the named places around it.
- **Tap a building** (Station or Street view) to see what it is: name, address, floors, height, year built, what it's used for, and the nearest subway exit.
- **Platform**: down the E 42 St stairs and through the Lexington Av tunnel to the uptown 4/5/6 platform. Trains pull in when the timetable says they do. "Underground" shows the other Midtown lines.
- **Map**: the whole subway on a real map of the city: land and water, parks, airports, highways and main roads, and neighbourhood names. Zoom in for every street and its name. Tap a station for its trains, exits and nearby places; tap a line to see exactly where it stops right now; pick two stations to plan a trip.

Times are scheduled times from the MTA timetable, not live tracking.

## Files
- `index.html`: the app (built; don't edit by hand)
- `nyc.json`: the timetable, exits and places the app loads
- `buildings.json`: real building outlines, details and 3D shapes for Midtown (made by the data job)
- `map/`: the subway map's base map (`base.json`, plus street tiles in `map/t/` that load as you zoom in; made by the data job)
- `src/`: source. Edit `src/shell.html` and `src/js/*.js`, then run `python3 src/build.py` to rebuild `index.html`.
- `scripts/`: how the data is made. `python3 scripts/refresh.py` rebuilds everything.
- `.github/workflows/data.yml`: runs that refresh on GitHub every night (and whenever `scripts/` changes)
- `data/raw/`: the downloaded source files

## Data
- Subway timetable: MTA GTFS static feed (via the `mta-gtfs-static` npm package), 14 Dec 2026
- Station info: MTA Stations.csv (via the `mta-subway-stations` npm package)
- Exits: MTA Subway Entrances and Exits: 2024 (data.ny.gov)
- Places: NYC CommonPlace (NYC Open Data)
- Buildings: NYC Building Footprints and PLUTO (NYC Open Data), refreshed monthly
- 3D building shapes (setbacks, crowns, spires, roof shapes), facade colours and materials: © OpenStreetMap contributors (ODbL), via the Overpass API, where mappers have recorded them
- Subway map base map (coastline, water, parks, airports, roads, streets, neighbourhood names): © OpenStreetMap contributors (ODbL), via the Overpass API, refreshed monthly
- Street and avenue positions in 3D are measured from the building footprints, so the streets, sidewalks and buildings line up

Every building in 3D Midtown is drawn from its real outline and height. Where OpenStreetMap has no colour or material for a building, its look comes from its age, height and use (pre-war brick and limestone, post-war glass and grid facades), with windows spaced to its real floor count. Grand Central, the Chrysler Building and the Empire State Building keep hand-built models fitted to their real outlines. Until `buildings.json` exists, the other buildings are stand-ins.
