# Yerevan Drive

A single-player, browser-based driving game on Yerevan's mapped streets. Start at Republic Square, explore twelve districts, or jump to eight landmark areas including Zvartnots arrivals. No account, location access, API key, or game server is required.

**Mashtots pilot** · Open `/?pilot=1` on your game server or use **B → Mashtots Avenue** after starting. Drive northeast through Pushkin Street. Try **K** for the cockpit, **N** for wet pavement and **F** for frame rate. Medium or higher enables dynamic wet reflections and the street lighting pass. [Side-by-side review and missing references](docs/mashtots/README.md)

![Republic Square opening view](docs/reconstruction/places/opening.jpg)

**December 2026 reconstruction** · [Results, coverage and limitations](RECONSTRUCTION.md) · [Driver footage](docs/reconstruction/drive.mp4) · [Street inventory](audit/summary.json) · [Historical photographs](audit/references.json)

Select **Ultra** in Settings for the longest draw distance. While driving, press **I** for an unobstructed view from the left seat and **U** to hide the instruments. These options are also in Pause. Tap anywhere outside a control to restore the instruments. Mobile pedals and map attribution stay available. Select **Auto** on slower devices.

After starting the development server, visit `/audit/` to inspect streets and `/audit/camera.html` to compare the running game with historic photos. Both tools and all reference photos are excluded from the production build.

**Visual scope.** The game uses real street and building data, an elevation grid, original procedural models and photographic materials. The architecture and road detailing remain approximate. It does not achieve the requested citywide photographic realism. See [reference comparisons](ARCHITECTURE.md), [geography and preparation](GEO.md), [asset credits](ATTRIBUTION.md) and [original verification record](VERIFICATION.md).

## Run

Use Node.js 22.12 or later, npm, and a modern WebGL 2 browser with hardware acceleration, DecompressionStream and Web Workers. Development used Node 24.22.3 and npm 11.19.1. In the extracted project directory run

```sh
npm ci
npm run dev
```

Open the URL printed by Vite. Press **Start Driving** or Enter. The bundled terrain and neighborhood tiles need an HTTP server. Opening index.html from the filesystem will fail. The public OpenFreeMap service adds distant vector context over HTTPS. Local streets and collisions work when that service is unreachable.

| Action | Keyboard | On screen |
| --- | --- | --- |
| Accelerate, brake and hold to reverse | W/S or ↑/↓ | Gas / Brake |
| Steer, drift | A/D or ←/→, Space | Arrows / Drift |
| Chase, overview, hood | C | Camera |
| Cockpit and rear-view mirror | K | Pause menu |
| Dry or wet asphalt on the pilot | N | Pause menu |
| Display FPS and actual rendering resolution | F | Pause menu |
| Driver view, hide instruments | I, U | Pause menu |
| Headlights, horn, sound | L, hold H, M | Lamp, hold horn, speaker |
| Recover, toggle mini-map | R, V | Reset, tap map or use Settings |
| Travel, pause or close | B, Escape | Map menu, pause / close |
| Vehicle, lighting, graphics, sound, radar | Tab to Settings | Gear |
| Copy a location | Tab to Share | Share or pause menu |

Touch controls allow simultaneous presses. Tap a landmark row to travel. A failed clipboard write opens a selectable link. The link retains the hosting path and contains position and heading only. Local preferences, discoveries and top speed are saved in `yerevan-drive:v1`. Clear that storage key to reset the profile. A shared URL needs to be hosted where the recipient can access it.

## Build and test

```sh
npm run typecheck
npm test
npm run build
npm run preview -- --host 0.0.0.0 --port 4173 --strictPort
```

The last command serves the static output in `dist/`. Run browser checks separately with port 5177 free. Playwright uses `CHROMIUM` if specified, then /usr/bin/chromium, then Playwright's Chromium. Install the latter with `npx playwright install chromium` if necessary. The network check needs curl.

```sh
npm run live
node tests/browser/production.mjs
npm run smoke
npm run mobile
WIDTH=640 HEIGHT=390 node tests/browser/smoke.mjs replay
WIDTH=900 HEIGHT=540 QUALITY=Low npm run captures
WIDTH=900 HEIGHT=540 QUALITY=Low npm run bench
```

Run the production check after building with the default relative base. It serves the actual dist directory at both / and /city/ to verify the location link and worker paths. The other browser checks start a Vite test server. Its inspection controls are excluded from standard production builds. Captures and benchmark JSON default to `test-results/`. Set `CAPTURES` to change the folder and `TEST_PORT` to select another local test port. Replay samples a 750 m continuous simulation with a brake and reverse check. Run `node tests/browser/smoke.mjs all` for combined captures, touch controls and recovery. For a test network where curl trusts the HTTPS proxy and Chromium does not, `LIVE_CURL=1` routes OpenFreeMap requests through system curl with TLS verification. The production game always uses browser networking. The 60-second benchmark holds W after warm-up. It measures animation frame intervals, including stalls, and records actual distance traveled. Use an otherwise idle machine.

## Deployment

Build with the committed lockfile and use the project folder containing package.json as the root. Only publish `dist/`. Preserve the filenames in `assets/`, `textures/` and `data/`. The default Vite base is relative. All requests use that base or the worker URLs generated by Vite. Serve JavaScript modules and workers with a JavaScript MIME type and .bin files as raw binary. Do not label the inner compressed tiles as HTTP gzip. A restrictive CSP needs same-origin scripts, styles, worker scripts, fonts and assets, inline map positioning styles, image data/blob URLs and HTTPS connections to tiles.openfreemap.org.

- **Vercel** — Import the repository, choose Vite and Node 24, set Install Command to `npm ci`, Build Command to `npm run build` and Output Directory to `dist`. Deploy the production branch. No rewrites or secrets are needed.
- **Netlify** — Import the repository, set the base directory to the project root, set NODE_VERSION to 24, Build command to `npm ci && npm run build` and Publish directory to `dist`. Deploy. For manual deployment, build locally and upload the contents of dist.
- **GitHub Pages** — For a repository named yerevan_drive, build with `npm ci && BASE_PATH=/yerevan_drive/ npm run build`. For an owner site or a custom domain use `BASE_PATH=/`. In Settings → Pages choose GitHub Actions. Add a Pages workflow using actions/checkout@v4, actions/setup-node@v4 with Node 24, the build command above, actions/upload-pages-artifact@v3 with path dist and actions/deploy-pages@v4 with environment github-pages. Grant contents read, pages write and id-token write. Run it on pushes to the desired branch. Use the published root with a trailing slash and the optional share query. The repository includes [a workflow template](docs/pages.yml) to copy to .github/workflows/pages.yml.

The repository and a hosted game are separate. Only the static output is needed by a game host.

## Implementation notes

- **World** — MapEngine owns MapLibre and the Liberty-derived Mercator style. ThreeLayer uses the same canvas, camera projection and depth buffer. A 3D local frame uses X east, Y up and Z south. Heading θ increases clockwise from north. Rotating the model's local −Z by −θ about +Y gives simulation forward (sin θ, cos θ) in east/north coordinates. The projection uses a fixed horizontal scale at the geographic origin and MapLibre's local altitude scale. MapLibre limits the pitch to 85°. The hood camera sits forward of the cabin to avoid occlusion.
- **Streaming** — WorldIndex holds up to nine local tiles, queries 50 m cells and deduplicates full OSM ways. SpawnResolver checks a conservative footprint before travel. RoadMeshBuilder unions buffered centerlines in a worker. Streets triangulates and drapes the result over the terrain. Architecture groups buildings into chunks with distance-based detail and instances trees. Atmosphere samples a real elevation profile in each direction. The bundled reflection probe was prefiltered to reduce startup work.
- **Driving** — GameLoop uses a 120 Hz fixed step, a 50 ms clamp and a six-step limit. CarPhysics and Collision operate on plain serializable data. The rendering pose interpolates heading along the shortest arc. Tune dimensions, wheel geometry, mass, torque response, braking, gearing, drag, steering and grip in [vehicles.ts](src/data/vehicles.ts). CarMesh animates the wheels, suspension and lights. AudioEngine uses procedural Web Audio voices unlocked by the start gesture.
- **Extensions** — Add a named geographic pin and a verified entrance as described in [GEO.md](GEO.md), then update the eight-place count, discovery radii and saved-ID validation in main.ts, HUD.ts and Storage.ts. Recheck clearance, correct direction and sharing in all vehicles.
