# Isometro
Interactive Subway Map

A New York subway app built around Grand Central-42 St, with a 3D view of Midtown.

- **Station**: your station from above, the next trains each way, every exit, and what's around it.
- **Street**: street level at any exit in Midtown (about 30th to 61st St), with the named places around it.
- **Platform**: down the E 42 St stairs and through the Lexington Av tunnel to the uptown 4/5/6 platform. Trains pull in when the timetable says they do. "Underground" shows the other Midtown lines.
- **Map**: the whole subway on a real map. Tap a station for its trains, exits and nearby places; tap a line to see exactly where it stops right now; pick two stations to plan a trip.

Times are scheduled times from the MTA timetable, not live tracking.

## Files
- `index.html`: the app (built; don't edit by hand)
- `nyc.json`: the data the app loads
- `src/`: source. Edit `src/shell.html` and `src/js/*.js`, then run `python3 src/build.py` to rebuild `index.html`.
- `scripts/`: how the data was made
- `data/raw/`: the downloaded source files

## Data
- Subway timetable: MTA GTFS static feed (via the `mta-gtfs-static` npm package), 14 Dec 2026
- Station info: MTA Stations.csv (via the `mta-subway-stations` npm package)
- Exits: MTA Subway Entrances and Exits: 2024 (data.ny.gov)
- Places: NYC CommonPlace (NYC Open Data)

Except for the landmark towers, the 3D buildings are stand-ins, not real building shapes.
