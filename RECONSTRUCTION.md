# December 2026 street reconstruction

**The project remains an approximate driving game.** The bundled street model reaches all twelve district checkpoints and the airport. The available evidence does not support one-to-one street recognition, survey-grade curbs or dashcam realism. Zero kilometres have been independently verified in both directions. No curb survey samples are available, so the median and 95th-percentile errors are unknown. The 0.5 m and 1.5 m targets remain untested.

[Gameplay captures](docs/reconstruction/places/) · [Reference cameras](docs/reconstruction/survey/) · [Driving clip](docs/reconstruction/drive.mp4) · [Inventory totals](audit/summary.json) · [Coverage by road class](audit/coverage.csv) · [All segment gaps](audit/gaps.csv.gz) · [Sources and rights](ATTRIBUTION.md)

## Explore the evidence

Start with `npm ci` and `npm run dev`. The following addresses are relative to the printed URL. Use the default development base.

- `/audit/` shows the full inventory. Filter by district, reachability or missing parts. Search by Armenian or English street name, way ID or exact identifier such as `307787275/0/0`. Press Enter, select a line, then use **Locate**, **Reverse view** or **Camera**. North is up. The arrow represents the chosen inspection direction. Reversing the inspection does not change traffic rules. A zero count in the verified filter is intentional.
- `/audit/camera.html` opens saved photographs and the matching game captures. Select **Overlay** and adjust opacity or switch to **Side by side**. Use **Render in game** to project a new view, **Save camera** to download JSON and **Load JSON** to repeat it. Use only an authorized image for local comparison. The file stays in the browser.
- In the game, press **I** for a left-seat view, **U** to hide the instruments and **C** to return to chase. The driver position is 0.35 m left of the centre and 0.15 m aft, with nominal eye heights of 1.23 m for the coupe, 1.37 m for the sedan and 1.52 m for the SUV. This view suppresses the vehicle shell. Touch controls, critical errors and attribution stay accessible.

The developer tool uses the running WebGL scene, hides the car and disables incompatible distant map layers. It records latitude, longitude, eye height above the local road, resulting elevation, heading clockwise from north, pitch up, roll about camera Z, vertical field of view in degrees, viewport, drawing buffer, lighting and quality. Absolute elevation overrides eye height. The comparison tool uses nominal Commons coordinates. Lens, crop, bearing, roll and eye height lack surveyed camera calibration. A saved projection repeats the model view, subject to device pixel ratio and rendering differences. The production bundle contains neither the developer pages nor their photographs.

### Driver view on Ultra

The shots below use the regular left-seat camera, 720 × 432 drawing buffer, Golden Hour and hidden instruments. The car exterior and its contact shadow were removed from this mode after the first run showed open wheel wells through the nose mesh. Both captures use the corrected camera.

| Republic Square | Mashtots Avenue |
| --- | --- |
| ![Republic Square from the left seat](docs/reconstruction/driver/square-driver.jpg) | ![Mashtots looking up the avenue](docs/reconstruction/driver/mashtots-driver.jpg) |

## Coverage

The road source is the [Geofabrik OSM snapshot](GEO.md) dated 28 December 2026. Its replication time is distinct from observation or photography dates. The analysis covers mapped lines intersecting the driving rectangle, including neighbouring territory and the airport. It includes unnamed lanes and service ways. It excludes barred access categories, polygons and highway types outside the import rules. Unknown access, missing OSM ways, roads whose first point falls outside the extraction margin and later changes cannot be ruled out. Roadworks and temporary closures need current evidence.

Each physical node pair is counted once within a travel class, grade and structure. Opposing directions on a shared way count once. Separately mapped carriageways count separately. A new part starts at every source vertex, including junctions and tagged way changes, and at district and extent boundaries. Untagged width, surface and grade changes remain unknown. Vehicle coverage is tested against the installed ordered point pairs. Footpath presence uses the installed source way ID. The independent check compares the import with its source. It cannot detect ground truth missing from both.

| Network class | Parts | km | Meaning |
| --- | ---: | ---: | --- |
| Inferred, reachable | 147,225 | 4,758.933 | Directed graph reachable from Republic Square |
| Inferred, disconnected | 1,794 | 54.937 | Outside the connected component even ignoring direction |
| Inferred, one-way gap | 199 | 6.071 | Connected when direction is ignored |
| Missing vehicle | 3 | 0.099 | Emergency access, deliberately excluded |
| Inferred pedestrian / cycle | 44,665 | 781.751 | Separate from motor traffic |
| Missing pedestrian / cycle | 509 | 8.212 | Excluded path features, including tunnel tags |

Within district boundaries alone, approximately **2,989.514 km** of mapped vehicle centreline are reachable by graph traversal. The other 1,769.419 km of the reachable total are in the surrounding rectangle. Reachability does not prove collision-free passage or legal access. The coverage CSV's rendered column counts data installed for rendering, including disconnected scenery, without asserting that a camera saw every metre.

| District | Reachable km | Disconnected | One-way gap | Vehicle gap | Paths | Path gap |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Ajapnyak | 359.628 | 0.486 | 0.000 | 0.000 | 61.748 | 0.158 |
| Arabkir | 242.133 | 1.087 | 0.000 | 0.000 | 79.847 | 1.375 |
| Avan | 112.516 | 0.213 | 0.033 | 0.000 | 34.141 | 0.016 |
| Davtashen | 113.504 | 0.000 | 0.000 | 0.000 | 18.572 | 0.056 |
| Erebuni | 385.923 | 0.572 | 0.137 | 0.000 | 41.716 | 0.130 |
| Kanaker-Zeytun | 153.688 | 0.099 | 0.000 | 0.051 | 45.792 | 0.131 |
| Kentron | 309.240 | 1.127 | 0.255 | 0.000 | 217.352 | 4.959 |
| Malatia-Sebastia | 363.952 | 0.406 | 0.506 | 0.000 | 67.700 | 0.000 |
| Nor Nork | 254.075 | 0.188 | 0.000 | 0.048 | 79.967 | 0.223 |
| Nork-Marash | 64.024 | 0.476 | 0.000 | 0.000 | 8.924 | 0.010 |
| Nubarashen | 136.518 | 1.434 | 0.000 | 0.000 | 1.104 | 0.000 |
| Outskirts | 1,769.419 | 46.399 | 5.141 | 0.000 | 35.599 | 0.104 |
| Shengavit | 494.313 | 2.451 | 0.000 | 0.000 | 89.291 | 1.051 |

For every row, both current-image directions and independent verification remain at **0 km**. The four historic photographs are point observations. No distance was extrapolated from them. Flags for both directions are stored separately in [the gap register](audit/gaps.csv.gz) and [coverage table](audit/coverage.csv).

### Exceptions requiring a field check

- `1259709355/0/0` in Nor Nork and `1436859038/0/0`, `1436859038/1/0` in Kanaker-Zeytun are tagged `service=emergency_access`. Confirm public access before introducing any of them into ordinary traffic. The earlier import omitted drive-through service ways. Including them recovered 183 additional parts.
- At local coordinates (−3433.33, 3693.72) and (−3434.35, 3682.31), way 1234785053 crosses 1458686727 twice without shared nodes or different grade tags. The affected pairs are 0/1 and 1/2 respectively. A level survey and imagery of all approaches are needed. These are potential missing or incorrectly merged junctions.
- Among 198 crossing pairs, 196 have different layer or structure tags. Field confirmation of vertical separation is missing. The comparison found zero extraneous installed road IDs, zero coincident distinct road nodes and zero duplicate node pairs under the inventory rule. Pavement unions, untagged intersections, paths, turn restrictions and off-road shortcuts can still create false connections in gameplay.

### File formats and evidence

The gzip JSON [inventory](audit/inventory.bin) uses stable keys within this extract. Each segment record stores way ID, zero-based node pair index in normalized travel order, part index, start and end east/north in centimetres, district, status, length in metres, candidate left and right building ID arrays, vehicle degree at the source pair's two endpoints, suspect-crossing flag and the two OSM node IDs. A boundary cut retains the original pair's degrees. The way table stores highway class, local and English names, model width, source lanes and surface, flags (1 one-way, 2 bridge, 4 tunnel), layer, tagged width, turn lanes, location and service subtype. Empty values mean unknown. The coordinate system and conversion are documented in [GEO.md](GEO.md).

Each frontage list uses outlines within 24 m, ordered by projection onto that part. A short part can contain ties, corners and buildings behind other buildings. Reversing the viewing direction swaps sides and reverses each list. Degrees count incident undirected graph links. Actual visible exits, windows, setbacks, individual entrances and occlusion need independent checks.

The gap register separates surface, left and right appearance, grade and furniture from network status. **Measured** requires independent dimensions with uncertainty. **Photo-matched** requires confirmed correspondence at the target date. Neither criterion was met. **Inferred** includes stable estimates from map tags or historical cues. **Missing** means the model or suitable evidence is absent. A missing frontage candidate can also indicate open space. Each row identifies the needed evidence. Collect dated, licensed, geotagged sequences in both directions, photos of both frontages, a transverse curb and lane survey, longitudinal levels, furniture locations, junction approaches, bridge clearances and access confirmation as applicable. No present-day appearance was inferred solely from a centreline.

## Historical camera review

The [reference register](audit/references.json) separates capture dates from publication dates, documents rights, identifies the relevant road part and gives approximate angle and distance to that part. [Camera settings](audit/views.json) and [output measurements](docs/reconstruction/survey/cameras.json) are linked by camera ID. The offset from the camera point to the modelled centreline is a consistency check, never a curb error. A photograph on a median can be several metres from the outbound centreline. No photo supplied a surveyed control point or a contemporaneous overlap suitable for multiview reconstruction.

| Camera and road part | Near | Middle | Far and reverse |
| --- | --- | --- | --- |
| [Mashtots, April 2018](docs/reconstruction/survey/mashtots.jpg), 307787275/0/0 | The view shows the correct north-east axis. The divider is off centre. The historical scene has paired paint and obscured curbs. The model includes a raised seam and crossings. | Added a larger canopy and suspended lines. Trees remain too regular and buildings too exposed. The spring shade, traffic and crowd are absent. | Extended the DEM under Matenadaran and checked Mother Armenia above it. The slope and steps are simplified. [Next position](docs/reconstruction/survey/upper.jpg) and [reverse](docs/reconstruction/survey/return.jpg) have no matching dated reverse photo. |
| [Gorgagortsneri, May 2024](docs/reconstruction/survey/residential.jpg), 364724123/1/0 | The raised pipe now spans the road on supports and the kiosk to the left has a lowered roof. Exact spans, wall texture, setback and service opening are uncertain. | The pavement edge and bend look wider and sharper in the model. Grass verge, repairs, parked cars and wet patches are missing. | The right apartment block is approximate. [Next position](docs/reconstruction/survey/residential2.jpg) and [reverse](docs/reconstruction/survey/residential3.jpg) expose other unverified facades. |
| [Artashisyan, March 2022](docs/reconstruction/survey/artashisyan.jpg), 1137353939/0/0 | Added dark tuff tones, projecting balconies and overhead lines at the apartment row. Windows and ground-floor units remain generic. | The right-hand rhythm and low opposite side are present. Parking, lamp shapes, median treatment and road wear differ. | The [second photograph position](docs/reconstruction/survey/heldout.jpg), 1137353937/0/0, shows an incorrect opening and far view. It was reserved from modelling, but was seen in source screening and comes from the same walk. No blind independent result is claimed. |
| [Victory Bridge](docs/reconstruction/survey/bridge.jpg) and [airport approach](docs/reconstruction/survey/airport.jpg) | A ground-level lamp that intersected the deck was removed. The night view shows the terminal glass. | Deck profile, parapets, portal height and terminal access geometry need field checks. | No matched two-way imagery or current lighting record. |

The reference images have different seasons, historic lighting, focal lengths and occlusions. Inferences are replaceable in `Architecture.ts`, `StreetEdges.ts` and `Sightlines.ts`. Keep any unconfirmed lettering neutral. See the [earlier landmark review](ARCHITECTURE.md) for separate historical sources. No texture or mesh came from a proprietary panorama.

## Model and rendering limits

- The local east/north coordinate origin is 40.1776° N, 44.5126° E. Heights use metres in the Mapzen Terrarium mosaic's elevation frame, approximating sea level. The contributing vertical datums have no independently confirmed local transformation. Neither GPS ellipsoid height nor a lane survey should be substituted directly. City and regional spacing are 64 m and 320 m. See [geography](GEO.md) and [asset provenance](ATTRIBUTION.md).
- Ground roads use buffers of mapped or estimated width, with merged junctions, raised sidewalks and linework anchored in world coordinates. Foot and cycle paths are separate. Buildings preserve footprint order, openings between outlines and holes. Material hints and heights come from available tags. Entrances, gates, retaining walls, power lines, lights and crossings come from local features where available. Remaining canopy, shop bays, drain locations, curb heights, roof shapes, pole spacing and paint wear are estimates. Actual turn pockets, parking, curb cuts, islands and directional arrows are incomplete.
- Separate bridge and tunnel geometry uses a shared height function for wheel positions, headlights, car orientation and camera slope. Clearance, crown and end transitions are estimated. At overlapping surfaces the nearest road and heading select the level. Ground collision is still a swept 2D envelope with structure and wall exceptions. Height selection can fail during a turn, decks can intersect, and rails are not uniformly solid. The vehicle physics does not simulate every grade force.
- A terrain horizon includes curvature and distant snow tint. [Ararat calculations](audit/skyline.csv) use the regional grid's 5,108.5 m high point, bilinear sampling and a 3 m viewing height. Bearings range from 189.39° at the airport to 205.51° at Nubarashen. Modelled summit elevation is 3.25°–4.69° above horizontal. No sampled terrain between 1.8 km and 1.6 km short of the summit blocks those rays. The game uses cubic sampling and a 2,048-direction profile. Local buildings, sightlines, angular width, atmospheric visibility and mountain appearance need photographic confirmation.
- Lighting uses approximate solar declination and equation of time on 15 December 2026 at 10:15, 16:27, 17:48 and 21:00 Armenia time. Below-horizon light uses a visual fill. HDR sky and reflections, haze and indirect light are approximations. A local angular mask modulates the car paint and glass near walls and trees. Spotlights illuminate geometry with an additional pavement wash. Reflections, illumination and shadows are not path traced or photometrically calibrated.
- Auto selects Low through High. Ultra raises the road radius to 300 m, building radius to 390 m, shadow map to 2,048 per side, facade anisotropy to 8 and device pixel ratio cap to 2. Compressed vector geometry streams ahead of the car. Meshes are generated locally with worker tessellation, batching and instanced foliage. There is no separately downloaded photogrammetric mesh. Mipmapped materials, simpler Low shaders and common collision data preserve drivability across presets. Distance transitions, repetitive surfaces and disappearing fine wires are visible.

## Performance and motion checks

Measured on a Linux VM with a two-core AMD EPYC 9V74 quota, no dedicated GPU, Chromium 156.0.8078.79, ANGLE Vulkan SwiftShader. Each development run used the same 720 × 432 CSS viewport, warm-up and full throttle at Republic Square. The median is 1,000 divided by the median animation interval in milliseconds. Animation callbacks can outnumber completed scene renders. Both runs used local assets with zero successful live tile responses. These measurements precede the final camera controls and local facade corrections. They give no physical-GPU or mobile FPS estimate.

| Preset and raw data | Drawing buffer | Elapsed | Frame intervals | Median FPS | p95 interval | Simulated travel |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| [Auto](docs/reconstruction/benchmarks/Auto.json) | 633 × 380 | 60.09 s | 87 | 1.07 | 1,933 ms | 37.76 m |
| [Ultra](docs/reconstruction/benchmarks/Ultra.json) | 720 × 432 | 63.84 s | 27 | 0.28 | 5,983 ms | 4.74 m |

**60 FPS was not achieved.** The physics step is capped at 50 ms of advancement per animation callback to avoid tunnelling after stalls. This explains the short, unequal travel distances. Use hardware acceleration. Hardware performance remains unverified.

## Validation and reproduction

The deterministic test driver covered **12,052.32 m** from Republic Square toward Zvartnots, ending 1.69 m from the route goal with 99 neighbourhood loads, 1.68 m maximum lateral deviation from the fixture and zero off-asphalt samples. The route polyline itself is 12,065.6 m. The independent one-metre clearance check and all eight landmark spawn checks passed. The test suite has 41 passing tests. A separate network check decoded the live zoom-14 OpenFreeMap tile at 10217/6192. Chromium tests covered controls, combined touch inputs, resizing, all quality selections, switching vehicles, retrying an interrupted airport load and restoring WebGL. Touch tests used emulation. The compiled game was tested at the root and under `/city/` with the inspection API absent.

- [Clip](docs/reconstruction/drive.mp4) shows the first 83.78 m around Republic Square, 128 consecutive frames over 12.8 seconds of simulated driving. The controller generates 20 Hz digital inputs with 120 Hz physics. Every twelfth step is recorded from the same canvas. The silent MP4 uses 10 FPS, no cuts or interpolated frames and one column of padding for H.264. It was captured before late changes on the other corridors and the additional camera controls. Playback speed represents simulated time. **It does not demonstrate real-time performance or a full airport recording.**
- [Replay](docs/reconstruction/replay/) shows selected frames over 750.54 m, including the westward tile seam at x = −400 m, braking and reversing. [Faster simulation](docs/reconstruction/speed/) samples nine points on a 571.97 m straight run along Mashtots, reaching 221.63 km/h in the game. These runs pause for rendering at the samples. There is no guarantee against popping between samples, texture sliding, flicker, tile gaps or temporary wheel separation.
- [Landmark and district captures](docs/reconstruction/places/) show one approach per original pin and district, plus the opening screen. They were made on Low before the local camera review corrections. Use [the newer review images](docs/reconstruction/survey/) to inspect the corrected avenue, apartment block, pipe, kiosk and deck. The captures are illustrative samples. A successful spawn alone gives no evidence of physical likeness.
- The developer pages passed browser checks for map search, reversing frontage order, network filters, switching references, overlay opacity, live 512 × 384 camera projection and preference isolation. The standalone HTML files were tested as individual documents over local HTTP. Opening local file URLs is blocked by the test browser's policy.

### Rebuild

Follow [GEO.md](GEO.md) to generate the local tiles, route, gzip inventory, coverage table and diagnostics from the pinned extract. Terrain and texture sources are in [ATTRIBUTION.md](ATTRIBUTION.md). The stored assets are sufficient for a clean game build. Run from the project root after installing dependencies. The commands below write test output outside the tracked capture folders.

```sh
npm test
npm run build
node tests/browser/production.mjs
npm run live
npm run mobile
npm run smoke
python3 scripts/coverage-map.py ../Yerevan-Coverage.html
python3 scripts/comparisons.py ../Yerevan-Comparisons.html
node tests/browser/audit.mjs ..
QUALITY=Low CAPTURES=test-results/survey node tests/browser/smoke.mjs survey
WIDTH=780 HEIGHT=468 QUALITY=Low CAPTURES=test-results/places node tests/browser/smoke.mjs places
WIDTH=700 HEIGHT=408 QUALITY=Low CAPTURES=test-results/replay node tests/browser/smoke.mjs replay
WIDTH=690 HEIGHT=402 QUALITY=Low CAPTURES=test-results/speed node tests/browser/smoke.mjs speed
WIDTH=720 HEIGHT=432 QUALITY=Ultra ONLY=mashtots CAPTURES=test-results/driver node tests/browser/smoke.mjs driver
WIDTH=720 HEIGHT=432 QUALITY=Auto CAPTURES=test-results/Auto npm run bench
WIDTH=720 HEIGHT=432 QUALITY=Ultra CAPTURES=test-results/Ultra npm run bench
WIDTH=672 HEIGHT=378 QUALITY=Low CAPTURES=test-results/film node tests/browser/smoke.mjs film
ffmpeg -framerate 10 -i test-results/film/%04d.jpg -vf 'pad=ceil(iw/2)*2:ceil(ih/2)*2' -c:v libx264 -pix_fmt yuv420p -crf 16 -movflags +faststart test-results/drive.mp4
```

To update the offline comparisons, copy the reviewed survey JPEGs and their `cameras.json` to `docs/reconstruction/survey/` before running the comparison packager. The full developer dataset and captures remain outside `public/`. Deploy only `dist/`. All street imagery, source links, licenses and camera IDs should remain together when redistributing the separate evidence package.
