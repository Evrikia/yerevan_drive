# Yerevan road and district data

## Source, license and limits

The bundled neighborhood files in `public/data/*_*.bin`, the district rings in `src/data/districts.json` and the centerline fixture in `tests/unit/airport-route.json` are a derivative database of **© [OpenStreetMap contributors](https://www.openstreetmap.org/copyright)**. They are distributed under the [Open Database License 1.0](https://opendatacommons.org/licenses/odbl/1-0/). These files and their source transformations are included in the repository. Retain the attribution and the license notice when redistributing. The elevation grids have a separate source. See [ATTRIBUTION.md](ATTRIBUTION.md) for those and the live map.

The source was the [Geofabrik Armenia extract](https://download.geofabrik.de/asia/armenia.html). Its PBF header reports replication timestamp `2026-12-28T21:21:02Z`. The supplied files use 810 gzip-compressed tiles totaling 9,939,864 bytes, including overlapping features. Deduplicated by feature ID there are 29,068 road ways (295 marked as bridges and 366 as tunnels), 116,938 building footprints and 27,998 street object nodes including gates, entrances, lamps and trees. These are counts of OSM features. A divided road can have several ways, and a complex may include several structures.

Administrative boundaries come from OSM `admin_level=5` relations. English display names follow the [Yerevan Municipality district list](https://www.yerevan.am/en/administrative-districts/). These community-mapped polygons may differ from official cadastral data. Point-in-polygon tests handle disjoint outer rings and holes. Malatia-Sebastia includes a separate airport polygon. Outside the districts the HUD uses “Outskirts”.

| District | OSM relation | District | OSM relation |
|---|---:|---|---:|
| Ajapnyak | 13404299 | Arabkir | 13404297 |
| Avan | 13404250 | Davtashen | 13404298 |
| Erebuni | 13404216 | Kanaker-Zeytun | 13404296 |
| Kentron | 13404218 | Malatia-Sebastia | 13404219 |
| Nor Nork | 13404220 | Nork-Marash | 13404217 |
| Nubarashen | 13404214 | Shengavit | 13404215 |

## Coordinates and streaming

The origin is 40.1776° N, 44.5126° E. The horizontal frame is Web Mercator scaled in metres at that latitude. For longitude λ and latitude φ in radians, use `R = 6378137 cos(φ₀)`, `x = R (λ − λ₀)` east and `y = R (asinh(tan φ) − asinh(tan φ₀))` north. Quantization to centimetres preserves shared road vertices. It does not imply survey-grade positional accuracy. The scale is fixed across this small region. Headings in radians increase clockwise from north, giving forward vector `(sin θ, cos θ)`.

The bounds enclose every outer district ring and Zvartnots aerodrome way 26390363, rounded outward to integer metres and padded by 250 m. The SW and NE corners are `(-13050, -12680)` and `(9536, 7398)`, approximately 40.063598° N, 44.359167° E to 40.244025° N, 44.624718° E. This rectangle includes some neighboring towns. Additional source coverage extends at least 450 m past the limit for camera context.

The local index serves driving geometry independently of zoom, visual quality and the live OpenFreeMap tiles. Files are named `i_j.bin` for 800 m squares centered on `(800i, 800j)`. Serve them as ordinary binary files with the inner gzip stream intact. Browser `DecompressionStream` decodes UTF-8 JSON with three tables, whose row layouts are declared in [WorldIndex.ts](src/map/WorldIndex.ts). The tile at the initial focus is 87,353 bytes. A load requests the 400 m neighborhood on each side, usually one to four tiles, with extra coverage for the airport arrivals entrance. Late or failed downloads do not replace the current neighborhood. Nine decoded tiles are retained in least-recently-loaded order.

Each tile contains complete road polylines and polygons whose bounding boxes touch it, with holes grouped under each multipolygon exterior. Only the 50 m spatial lookup cells are clipped at the tile boundary. Query results deduplicate by OSM way or area ID. Roads use numeric way IDs as strings. Polygon IDs use `w` or `r` for way or relation, plus a suffix for additional exterior rings. Runway centerline buffers use an `l` prefix.

The newer tables append optional material, roof shape and floor count to building records and include open polylines for paths, barriers and overhead power. The centre of the loading window leads the vehicle by up to 82 m. The audit clips to the playing bounds, so counts for the complete tiles include extra scenery. See [reconstruction results](RECONSTRUCTION.md) for the scope and coverage files.

## What is inferred

- [geo-tiles.py](scripts/geo-tiles.py) contains the complete mapping from OSM attributes to gameplay geometry. It favors explicit widths from 2.5 to 44 m. Otherwise a tagged lane counts as 3.45 m on primary, trunk or motorway roads and 3.15 m elsewhere, with 1 m total edge allowance. Roundabouts without tagged width get 0.8 m more. Untagged road widths range from 4 m for tracks to 12 m for motorways, adjusted for one-way streets. Widths, kerbs and lane markings are approximate.
- Roads retain class, direction, lane count, bridge, tunnel, layer, junction, surface, local name and English name when available. The street matcher favors Armenian names, nearby segments, heading agreement and the previous name. Footpaths, pedestrian streets, stairs, runways and explicitly private or forbidden roads are excluded from the spawn network. The Cascade stairs and stadium enclosure are solid. Vehicle clearances are tested against available mapped geometry. Informal barriers, gates, temporary closures, turn restrictions and legal access are incomplete. This is a game and unsuitable for navigation.
- Building height uses tagged height or 3.2 m per tagged level, then a use-based estimate. Unknown buildings default to 13 m near the center or 6.4 m elsewhere. Base heights use minimum heights or levels. Valid hexadecimal facade colors are preserved. Exact duplicate polygons are suppressed. Where building parts overlap a main footprint the main outline takes precedence, so individual roof levels can be simplified. Uncovered parts are retained. Some landscaping and street furniture are inferred.
- The camera may see small differences between this fixed local extract and the separately updated online map, particularly during construction or changes in roads and building tags. Terrain is smoothed. Bridge tags support crossing water, but the data do not provide a complete surveyed vertical model of decks and stacked junctions.

## Pins, road poses and verification

Add the geographic point to [landmarks.ts](src/data/landmarks.ts). Optionally add an entrance at the same index using a nearby local point and a public road way ID. Use `reverse: true` to face the opposite way on a two-way street. Keep the pin at the attraction and use the entrance for a better approach. The resolver projects the hint onto actual segments, prefers the selected way, checks the oriented SUV envelope, and can choose another clear road if the preferred position is obstructed. A valid shared pose is preserved, including clear off-road positions. The airport pin is on the airfield, around 610 m from the public arrivals entrance. The station and stadium pins also lie away from their access roads.

The road-graph script finds a directed path from Republic Square to a representative arterial node in each district and to airport arrivals. It penalizes service roads, skips tracks and widths below 3.5 m, and respects way direction. It reached 115,744 graph vertices. The saved airport route has 332 samples over 12,065.6 m. The geography tests load the actual shipped tiles, test each district checkpoint and all eight spawns, and sample the full path at intervals no larger than one metre with the oriented SUV footprint. This checks connectivity and clearance. It does not exercise steering through each bend or establish that every road is passable.

## Rebuilding from OSM

Runtime and normal development require no Python or PBF download. For data preparation, use Python 3.12 on Linux and run from the repository root. The intermediate extract remains outside the project. Geofabrik rotates snapshots. If the pinned file is retired, use the corresponding archive or supply your own copy matching the checksum. A newer extract requires rechecking the relation IDs, landmarks, counts, bounds and route fixture.

```sh
python3 -m venv ../geo-env
. ../geo-env/bin/activate
python -m pip install osmium==4.4.0 shapely==2.2.0
curl -fL https://download.geofabrik.de/asia/armenia/armenia-261228.osm.pbf -o ../armenia.osm.pbf
echo "9f6e0d9b9f94dacb9e830fd99381144f107d92621f99999730b702ce391e02a5  ../armenia.osm.pbf" | sha256sum -c -
python scripts/geo-extract.py ../armenia.osm.pbf > ../yerevan.jsonl
python scripts/geo-tiles.py ../yerevan.jsonl
python scripts/geo-route.py tests/unit/airport-route.json
python scripts/inventory.py ../yerevan.jsonl
python scripts/diagnostics.py
npm test
```

The extract step assembles areas with libosmium and keeps relevant ways, nodes and rings beginning in the expanded region 40.04–40.30° N by 44.30–44.70° E. The tile step retains only gameplay fields, computes bounds and writes the neighborhood and district files. Use the supplied files as the reference for this release.
