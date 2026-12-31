# Original verification record

This page records the first build at b0c2cf4. See [December reconstruction results](RECONSTRUCTION.md) for the new captures, tests, distances and Auto and Ultra performance.

## Environment and scope

Linux x86-64 cloud VM, two CPU cores of quota on AMD EPYC 9V74, no dedicated GPU. Node.js 24.22.3, npm 11.19.1, Playwright 1.58.2, Chromium 156.0.8078.79. All browser tests are headless. Touch and viewport checks are emulations. No public deployment was performed.

- A clean dependency install, strict TypeScript check and production build passed. The deterministic suite passed 36 tests. It checks frame-rate independence at 30/60/120 Hz, cardinal bearings, steering, full-circle movement, reverse, drift, wall and grazing impacts, thin obstacles, holes, bridge and tunnel exceptions, tile seams, loading failure, sharing validation, finite road generation and all eight spawn poses.
- All twelve district road checkpoints were reached from the center by directed road-graph traversal. The 332-point, 12,065.6 m airport route was regenerated and compared byte for byte. The largest vehicle's oriented footprint was checked at no more than 1 m intervals. A separate [continuous drive test](tests/unit/drive-route.test.ts) drove the Sports Coupe 12,052.32 m to within 1.69 m of the route endpoint. It used 120 Hz physics and collisions with 20 Hz digital control inputs. Across 99 neighborhood loads the car stayed on asphalt and the maximum centerline deviation was 1.68 m. There were no position or speed overrides after spawning. Full-route visual seam inspection and a manual end-to-end drive remain **unverified**.
- The independent live source check fetched Liberty, the planet metadata and the zoom-14 Yerevan vector tile at 10217/6192 with TLS verification. It decoded 37 building features, 469 transportation features, 129 named transportation features, 44 water features and 3 parks. A headless Chromium run rejected the environment's HTTPS proxy certificate. It successfully rendered the ten driving views from bundled data without live context. The game offers a retry for the distant map. A second run used the system curl trust store to load 120 live vector tile responses in Chromium. The transport override exists only in the test harness.
- The [browser tests](tests/browser/smoke.mjs) passed with all three vehicles, camera switching, all four times of day, the four graphics selections, radar, horn and sound controls, throttle, steering, drift release, reverse, recovery, fast travel, pause and blur. The touch test combined steering and gas, cancelled both inputs, and resized from landscape to [portrait](docs/captures/portrait.jpg).
- Aborting a requested airport tile triggered safe recovery and the retry reached arrivals. A forced WebGL context loss originally exposed a race with style loading. The fixed build waits for the new style, recreates the road worker and renderer, then restores the last safe pose. It passed the forced loss and restoration test at zero speed within 1 m and 1°.
- The [production test](tests/browser/production.mjs) opened the compiled static game at both / and /city/, started it by keyboard and recovered the exact input URL for 40.177600° N, 44.512600° E facing 90.0°. This used an instrumented clipboard and blocked live tiles.
- Real tab switching, device performance, physical touch hardware, audio output through speakers, full browser compatibility, all possible mobile safe areas, exhaustive shadow and LOD transitions and long-duration memory growth are **unverified**. There are no AI vehicles, pedestrians, accounts, online multiplayer or hosted gameplay services.

## Driving replay

The browser [replay](tests/browser/smoke.mjs) used the same [test driver](tests/unit/route-driver.ts) as the full simulation. It advanced digital inputs continuously for 750.54 m and rendered the following samples at 640 × 390 on Low. It paused automatic clock updates and reset the camera interpolation at each sample. The car stayed on asphalt within 0.85 m of the route. The road continued across the 800 m grid's first westward tile boundary at x = −400 m.

| Segment | Distance from start in metres |
| --- | --- |
| Republic Square turn | [44](docs/replay/drive-44.jpg) · [76](docs/replay/drive-76.jpg) · [116](docs/replay/drive-116.jpg) · [184](docs/replay/drive-184.jpg) |
| Junction and descent | [269](docs/replay/drive-269.jpg) · [342](docs/replay/drive-342.jpg) · [510](docs/replay/drive-510.jpg) |
| Tile crossing | [682](docs/replay/drive-682.jpg) · [705](docs/replay/drive-705.jpg) · [750](docs/replay/drive-750.jpg) |

The snapshots showed continuous pavement beneath the car. Several lane lines at the junction overlapped, and the distant trees and windows repeat. The test checked the lamp material intensity during [braking](docs/replay/braking.jpg) and [reversing](docs/replay/reversing.jpg). The white reverse lights are small at this resolution. Frame-by-frame flicker, wheel contact and texture stability between samples remain **unverified**.

## Performance

The [raw benchmark](docs/benchmark.json) records 61.67 s after warm-up at 900 × 540 CSS pixels, Low quality, 792 × 475 drawing buffer. The two-core cloud VM ran ANGLE Vulkan with SwiftShader software rendering. The median animation-frame rate was **0.97 FPS**, and 95th-percentile frame time was **3,483.2 ms**. The 60 FPS target was missed. A short throttle run covered only 23.42 m because long frames are clamped. This final run used local road data with no successful live tiles. A second Chromium process started during part of the sample and competed for CPU time. An [earlier run](docs/benchmark-before.json) before the hood, road material and distant haze adjustments measured 1.07 FPS median and 2,066.5 ms at the 95th percentile under the same resolution and quality settings. It measured browser frame callbacks, which can outnumber completed map renders. Use hardware-accelerated WebGL 2 for play. Performance on a representative laptop or phone is **unverified**.

The instrumented Low run at the square ended with 68 tracked Three.js geometries and 20 tracked textures, with 208,146 triangles in the last map render. Counts vary by location. The two largest environment allocations are 16 MiB for the 2048 × 1024 half-float sky and 6 MiB for the prefiltered half-float probe. A 1024² RGBA8 texture with a full mip chain needs approximately 5.33 MiB. Those are storage calculations. Peak GPU bytes across Three.js, MapLibre and browser back buffers are **unverified**. The project bounds tiles and releases retired meshes. It uses standard generated mipmaps, without a dedicated compressed GPU texture streaming pipeline.

## In-game views

These are unedited live WebGL captures. The camera comparison omits HTML controls so the view is visible. See [the opening screen](docs/captures/opening.jpg) for the interface and [ARCHITECTURE.md](ARCHITECTURE.md) for dated site references and reconstruction notes.

| Location and lighting | Chase | Hood |
| --- | --- | --- |
| Republic Square · golden hour | [Chase](docs/captures/square-chase.jpg) | [Hood](docs/captures/square-hood.jpg) |
| Cascade approach · morning | [Chase](docs/captures/cascade-chase.jpg) | [Hood](docs/captures/cascade-hood.jpg) |
| Arabkir street · golden hour | [Chase](docs/captures/residential-chase.jpg) | [Hood](docs/captures/residential-hood.jpg) |
| Hrazdan stadium area · dusk | [Chase](docs/captures/gorge-chase.jpg) | [Hood](docs/captures/gorge-hood.jpg) |
| Airport arrivals · night | [Chase](docs/captures/airport-chase.jpg) | [Hood](docs/captures/airport-hood.jpg) |

The square has a recognizable tower and arcade. The central paving, lane paint and lanterns lack the detail and wear visible in street photographs. At the Cascade the stepped façade follows a smoothed hill. Side streets reuse bay designs and have sparse vegetation. The gorge approach lacks detailed retaining walls and rock faces. Haze reduces the contrast at the boundary between local elevation and the distant map. A thin gap under the far skyline can still be visible on downhill roads. The [night view of the Cascade](docs/captures/smoke.jpg) shows the sedan's headlight footprint and simplified wall lighting. The terminal has generic window lighting and simplified access ramps. None of the ten positions has an exact camera-matched photographic survey. The reconstruction falls short of photorealism, particularly outside central Kentron.

The terrain grid cannot resolve exact camber or grade separation. Bridges permit driving over mapped water but can follow the ground too closely. Tunnels and stacked roads do not have individual surveyed decks. Markings are generated from lane counts and heuristics. Some intersections, steep curbs and tile transitions can have discontinuities, and decorative fixtures such as lamp posts are not individually collidable. Glass and paint reflect a static HDR probe with time-varying intensity rather than a real-time street reflection. The scenery has hard detail changes and distant fog. The sun positions and weather are artistic presets.
