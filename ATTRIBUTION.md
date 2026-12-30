# Sources and rights

The game, procedural vehicles, controls, sound synthesis, road generator and landmark meshes were made for this project. Do not use the model as a navigation aid.

## Street map

- [OpenFreeMap](https://openfreemap.org/), [© OpenMapTiles](https://openmaptiles.org/), data [© OpenStreetMap contributors](https://www.openstreetmap.org/copyright). The foreground uses the distributable ODbL database described in [GEO.md](GEO.md), including preparation scripts and the source date. Attribution links stay on the screen.
- [Liberty](https://tiles.openfreemap.org/styles/liberty) and the [vector schema](https://openmaptiles.org/docs/schema/) informed the stripped-down style in MapEngine. It uses the public [planet TileJSON](https://tiles.openfreemap.org/planet). The project does not distribute a citywide copy of those vector tiles.
- Yerevan Municipality's [district list](https://www.yerevan.am/en/administrative-districts/) provided the names to check. The boundary coordinates are OSM contributors' work.

## Elevation

[SRTM and GMTED2010 terrain data courtesy of the U.S. Geological Survey](https://github.com/tilezen/joerd/blob/master/docs/attribution.md). Global ETOPO1 terrain data U.S. National Oceanic and Atmospheric Administration. Europe terrain data produced using Copernicus data and information funded by the European Union, EU-DEM layers. Derived from the Mapzen / Tilezen [Terrain Tiles open dataset](https://registry.opendata.aws/terrain-tiles/) on AWS. These regional Terrarium products are mosaics. Individual cells do not identify a specific upstream survey.

The project samples the city at zoom 11 and the regional horizon at zoom 9, smooths the source gridded elevations to reduce roof noise, and resamples into two 513² arrays with 64 m and 320 m spacing respectively. Units on disk are unsigned little-endian decimetres. Grid centre height is about 994 m. The high point in the regional grid is about 5,108 m after resampling. The distant skyline uses apparent slopes from the car, with Earth curvature and a snow tint by altitude. Neither grid provides lane gradients, ramps or individual bridge heights. Run `python scripts/terrain.py` from the repository root with Python 3.12, NumPy, SciPy, Pillow and an internet connection to regenerate both files.

## Photographic materials

[Poly Haven](https://polyhaven.com/license) released these assets under [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). The files are general materials. The game applies them to Yerevan geometry at estimated scales. They do not document the exact street or time of day.

| Original | Creator credits | Game use |
| --- | --- | --- |
| [Asphalt 02](https://polyhaven.com/a/asphalt_02) | Rob Tuytel | Crack and patch variation |
| [Asphalt 04](https://polyhaven.com/a/asphalt_04) | Sergej Majboroda, Jenelle van Heerden | Aggregate, paint, normal and packed occlusion / roughness |
| [Concrete Pavement](https://polyhaven.com/a/concrete_pavement) | Charlotte Baglioni | Pavement and curb surroundings |
| [Cobblestone Floor 01](https://polyhaven.com/a/cobblestone_floor_01) | Rob Tuytel | Mapped paved areas |
| [Gravel Floor](https://polyhaven.com/a/gravel_floor) | Matterfield, Jenelle van Heerden | Loose roads |
| [Rocky Terrain 02](https://polyhaven.com/a/rocky_terrain_02) | Amal Kumar | Ground cover in parks |
| [Belfast Sunset Pure Sky](https://polyhaven.com/a/belfast_sunset_puresky) | Dimitrios Savva, Greg Zaal, Jarod Guest | 2k HDR sky with procedural colour grading |
| [Venice Sunset](https://polyhaven.com/a/venice_sunset) | Greg Zaal | 1k HDR lighting probe. Three.js prefilters it into a half-float environment map. Run `node scripts/prefilter.mjs` after installation with Chromium available to recreate reflection.bin. |
| [Stone Tile Wall](https://polyhaven.com/a/stone_tile_wall) | Charlotte Baglioni | Tinted façade masonry |

See [ARCHITECTURE.md](ARCHITECTURE.md) for eight site comparisons, dated photographs with licenses and the inferred building details. Only links to the references are included.

## Software and fonts

See `package-lock.json` for exact versions. Three.js is MIT, MapLibre GL JS is BSD-3-Clause, Clipper is Boost-1.0, Tailwind CSS is MIT, and Lucide is ISC with Feather's MIT notice. Inter by Rasmus Andersson and Barlow / Barlow Condensed by Jeremy Tribby are SIL Open Font License 1.1. The static build includes [third-party notices](public/NOTICES.txt) at its root.
