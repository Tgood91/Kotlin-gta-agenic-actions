# Calgary map data

Builds `public/calgary/calgary.json`, which the map page at `/calgary/index.html` draws.

1. Download the Calgary `.osm.pbf` from https://download.bbbike.org/osm/bbbike/Calgary/
2. `npm install && node build.mjs path/to/Calgary.osm.pbf`

3. `node downtown.mjs path/to/Calgary.osm.pbf` builds `src/game/downtown.json`, the drivable downtown.

Coordinates are tenths of a metre from the Calgary Tower (x east, z south). Each line stores its first point, then the step to each next point.

- `roads`: `[class, name, type, quadrant, flags, lanes, points]`. Flags: 1 one-way along the points, 2 one-way against them, 4 bridge, 8 tunnel. Lanes is 0 when unknown.
- `parks`, `water`: `[name, quadrant, square metres, rings]`. Fill with the even-odd rule.

Map data © OpenStreetMap contributors, under the Open Database License. Keep the credit visible wherever the map is shown.
