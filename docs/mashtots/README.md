# Mashtots Avenue at Pushkin Street

**Review build · 293.5 m · Yerevan, Armenia**

The section starts near 40.182876° N, 44.510114° E and runs northeast to 40.184820° N, 44.512446° E. Street distances use one local unit per metre. The two opposite carriageways share the same rendering and collision data as the rest of Yerevan Drive.

Launch with `?pilot=1` for September daylight. Otherwise, press **B** during play and select **Mashtots Avenue**. Press **K** for a generic cockpit with a steering wheel, rev bar, speed, gear, headlight indicator and a live rear-view mirror. **I** gives an unobstructed driver view. **C** returns to chase view. **N** changes the appearance of the asphalt on the pilot. **F** displays measured frames per second, drawing buffer dimensions and effective quality. These controls are also in the pause menu. Wetness leaves vehicle dynamics unchanged.

## Review the evidence

The reference cameras are estimates. The 2018 position was adjusted to put the camera on the painted centre near its recorded coordinates. The 2015 images have no verified camera location. The dates differ from the map snapshot. Identifiable faces and license plates in the distributed comparisons have been blurred.

| Historic reference | Game on Medium |
| --- | --- |
| ![Avenue by Yerevantsi](../../audit/photos/mashtots.jpg) | ![Avenue](axis.jpg) |
| ![Number 27 by Armineaghayan](../../audit/photos/mashtots-27.jpg) | ![Number 27](front.jpg) |
| ![Entrance by Armineaghayan](../../audit/photos/mashtots-entry.jpg) | ![Entrance](portal.jpg) |

The avenue photo by [Yerevantsi](https://commons.wikimedia.org/wiki/File:Yerevan_Mashtots_Avenue_2018.jpg) dates to 16 April 2018 and is offered under [CC0](https://creativecommons.org/publicdomain/zero/1.0/). Both 11 September 2015 photos by [Armineaghayan](https://commons.wikimedia.org/wiki/Category:Mashtots_Avenue,_27) are [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). The oblique street view has an additional privacy blur. Both copies were recompressed. The [reference register](../../audit/mashtots.json) links all six originals for number 27. See [credits and licenses](../../ATTRIBUTION.md) for the map, terrain and materials. © OpenStreetMap contributors.

| Dry | Wet |
| --- | --- |
| ![Dry asphalt](chase.jpg) | ![Wet asphalt](wet.jpg) |
| ![Driver](road.jpg) | ![Cockpit](cockpit.jpg) |

[Pushkin approach](pushkin.jpg) · [Camera estimates and buffer sizes](cameras.json) · [Frame timing](pilot-benchmark.json) · [All 18 footprints and missing references](buildings.csv)

## Street checklist

| Feature | Status | Evidence and next check |
| --- | --- | --- |
| Geometry and driving | Done | Bundled OSM ways 307787275, 135473434 and 288103367 form the northeast route. The fixed-step test covers its full length, staying on asphalt. |
| Lanes and signals | Approximate | Both approaching ways tag the outer lane through and right. Paint lengths, widths, signal mounting and the 50-second visual cycle are estimates. The phase does not control vehicle physics. |
| Pavement and terrain | Approximate | Smoothed 64 m DEM grid, assumed lane widths and curb heights. The grid cannot resolve individual ramps or road camber. |
| Building 27 | Approximate | Historical red tuff appearance, light panels, arch, entrance number, cornice and balconies. Exact bays, height, entrance station and commercial lettering need new views. |
| Other 17 façades | Missing photos | Placeholder materials and openings. This count includes end buildings visible from the approach. No image of 42 was assigned to 42Ա. |
| Trees, entrances and furniture | Approximate | The local extract includes trees, lamps, crossings, entrance points, gates and bus stops. Some mapped trees conflict with inferred lane widths. Trunks are shifted toward the verge or skipped for clearance. Tree sizes, cable supports and shelter design are approximate. |
| Signs and brands | Missing photos | Only the address **27** was reproduced. Generic crossing symbols and blank shop panels are placeholders. No real brand or logo was added to the scene. Review the partial commercial lettering on the corner, the sale banner and vehicle badges in the 2015 series, plus the clipped shop name to the right of the portal. No unambiguous current brand identification or use permission is available. |
| Performance | Needs hardware test | The cloud session rendered 20 frames in 30.61 seconds, averaging 0.65 FPS on Low at 844 × 475 with two virtual CPUs and SwiftShader. The short benchmark samples the beginning of the route with local assets only. A 1080p run on the target GPU is still needed. |

For the next review, please provide current photos looking along both sidewalks, and straight-on façades and signs. The priority is **25, 36 and 38**, the other corners at Pushkin, followed by a current view of 27. Photos should be your own or cleared for use. Include the address and direction when available.

## What is implemented

The web renderer uses Three.js 0.182.0 and MapLibre GL JS 5.24.2 in one WebGL 2 context. Daylight uses the local sun direction around 13:18 on 11 September 2015, assuming UTC+4. The HDR sky and environment probe are licensed lighting references from other locations. Glass and vehicle surfaces use approximate environmental reflections. The working interior mirror renders a reversed rear camera. Exterior mirror housings retain reflective material. The cabin is shared across vehicles with model-specific trim. This prototype does not reproduce a specific production car.

Medium and higher enable depth-based contact shading, highlight roll-off, grading, a small bloom kernel and speed-dependent radial blur. The pass uses half-float colour where available. Wet mode adds a lower-resolution reflected view using a local road tangent plane. The plane can diverge from terrain on slopes. Low keeps the wet shader and omits the additional reflection and lens passes. The existing local map streams road batches. Urban building groups near the pilot use a finer grid and conservative wall occlusion checks. The distant hillside vegetation is illustrative.

## Reproduce the review

After `npm ci`, use Chromium and Node 22.12 or later. The browser tests deliberately disable the distant internet map and leave the local OSM meshes enabled. The benchmark uses successive map render events. On a slow host, the physics catch-up cap limits distance travelled during the benchmark.

```sh
npm test -- --maxWorkers=1
npm run build
CAPTURES=test-results/pilot QUALITY=Medium node tests/browser/smoke.mjs pilot
CAPTURES=test-results/pilot QUALITY=Low WIDTH=960 HEIGHT=540 node tests/browser/smoke.mjs pilot-bench
node scripts/pilot-review.mjs
```

The last command builds a standalone offline HTML comparison from the reviewed captures in this directory. The privacy script accepts a private directory of original thumbnails, checks their recorded digests, then applies the recorded masks before saving developer copies. No comparison photos ship in the production game. Further streets await review of this section.
