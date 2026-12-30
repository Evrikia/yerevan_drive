# Verification record

## Environment and scope

Linux x86-64 cloud VM, two CPU cores of quota on AMD EPYC 9V74, no dedicated GPU. Node.js 24.22.3, npm 11.19.1, Playwright 1.58.2, Chromium 156.0.8078.79. All browser tests are headless. Touch and viewport checks are emulations. No public deployment was performed.

- The deterministic suite passed 35 tests. It checks frame-rate independence at 30/60/120 Hz, cardinal bearings, steering, full-circle movement, reverse, drift, wall and grazing impacts, thin obstacles, holes, bridge and tunnel exceptions, tile seams, loading failure, sharing validation, finite road generation and all eight spawn poses.
- All twelve district road checkpoints were reached from the center by directed road-graph traversal. The 332-point, 12,065.6 m airport route was regenerated and compared byte for byte. The largest vehicle's oriented footprint was checked at no more than 1 m intervals. Driving the entire route manually, taking all turns under throttle and inspecting the full route for visual seams are **unverified**.
- The independent live source check fetched Liberty, the planet metadata and the zoom-14 Yerevan vector tile at 10217/6192 with TLS verification. It decoded 37 building features, 469 transportation features, 129 named transportation features, 44 water features and 3 parks. A headless Chromium run rejected the environment's HTTPS proxy certificate. It successfully rendered the ten driving views from bundled data without live context. The game offers a retry for the distant map.
- Device performance, physical touch hardware, audio output through speakers, full browser compatibility, all possible mobile safe areas, exhaustive shadow and LOD transitions and long-duration memory growth are **unverified**. There are no AI vehicles, pedestrians, accounts, online multiplayer or hosted gameplay services.

## Performance

The [raw benchmark](docs/benchmark.json) records 60.96 s after warm-up at 900 × 540 CSS pixels, Low quality, 792 × 475 drawing buffer. The two-core cloud VM ran ANGLE Vulkan with SwiftShader software rendering. The median animation-frame rate was **1.07 FPS**, and 95th-percentile frame time was **2,066.5 ms**. The 60 FPS target was missed. A short throttle run covered only 42.99 m because long frames are clamped. This run used local road data with no successful live tiles, before the final hood adjustment. It measured browser frame callbacks, which can outnumber completed map renders. Use hardware-accelerated WebGL 2 for play. Performance on a representative laptop or phone is **unverified**.

The instrumented Low run at the square ended with 67 tracked Three.js geometries and 19 tracked textures, with 209,988 triangles in the last map render. Counts vary by location. The two largest environment allocations are 16 MiB for the 2048 × 1024 half-float sky and 6 MiB for the prefiltered half-float probe. A 1024² RGBA8 texture with a full mip chain needs approximately 5.33 MiB. Those are storage calculations. Peak GPU bytes across Three.js, MapLibre and browser back buffers are **unverified**. The project bounds tiles and releases retired meshes. It uses standard generated mipmaps, without a dedicated compressed GPU texture streaming pipeline.

## In-game views

These are unedited live WebGL captures. The camera comparison omits HTML controls so the view is visible. See [the opening screen](docs/captures/opening.jpg) for the interface and [ARCHITECTURE.md](ARCHITECTURE.md) for dated site references and reconstruction notes.

| Location and lighting | Chase | Hood |
| --- | --- | --- |
| Republic Square · golden hour | [Chase](docs/captures/square-chase.jpg) | [Hood](docs/captures/square-hood.jpg) |
| Cascade approach · morning | [Chase](docs/captures/cascade-chase.jpg) | [Hood](docs/captures/cascade-hood.jpg) |
| Arabkir street · golden hour | [Chase](docs/captures/residential-chase.jpg) | [Hood](docs/captures/residential-hood.jpg) |
| Hrazdan stadium area · dusk | [Chase](docs/captures/gorge-chase.jpg) | [Hood](docs/captures/gorge-hood.jpg) |
| Airport arrivals · night | [Chase](docs/captures/airport-chase.jpg) | [Hood](docs/captures/airport-hood.jpg) |

The square has a recognizable tower and arcade. The central paving, lane paint and lanterns lack the detail and wear visible in street photographs. At the Cascade the stepped façade follows a smoothed hill. Side streets reuse bay designs and have sparse vegetation. The gorge approach lacks detailed retaining walls and rock faces. The terminal has generic window lighting and simplified access ramps. None of the ten positions has an exact camera-matched photographic survey. The reconstruction falls short of photorealism, particularly outside central Kentron.

The terrain grid cannot resolve exact camber or grade separation. Bridges permit driving over mapped water but can follow the ground too closely. Tunnels and stacked roads do not have individual surveyed decks. Markings are generated from lane counts and heuristics. Some intersections, steep curbs and tile transitions can have discontinuities, and decorative fixtures such as lamp posts are not individually collidable. Glass and paint reflect a static HDR probe with time-varying intensity rather than a real-time street reflection. The scenery has hard detail changes and distant fog. The sun positions and weather are artistic presets.
