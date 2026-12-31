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

See [ARCHITECTURE.md](ARCHITECTURE.md) for eight site comparisons, dated photographs with licenses and the inferred building details. The original eight comparisons use links. The separate developer study below includes four historical images.

## Software and fonts

See `package-lock.json` for exact versions. Three.js is MIT, MapLibre GL JS is BSD-3-Clause, Clipper is Boost-1.0, Tailwind CSS is MIT, and Lucide is ISC with Feather's MIT notice. Inter by Rasmus Andersson and Barlow / Barlow Condensed by Jeremy Tribby are SIL Open Font License 1.1. The static build includes [third-party notices](public/NOTICES.txt) at its root.

## Developer street study

[Photo manifest](audit/references.json) · [Camera estimates](audit/views.json) · [Capture metadata](docs/reconstruction/survey/cameras.json)

The files below are Wikimedia Commons thumbnails with pedestrian and vehicle regions blurred. Each manifest preserves the original thumbnail digest and records the privacy mask and new digest. Names identify their local copies. Publication times refer to the original Commons upload, in UTC. The camera time zone is unverified. The historical files are included in the source and offline comparison viewer only. No personal images, license plates or photographic pixels from these references appear in any game material.

| File and Commons page | Author | Capture date | Published | License |
| --- | --- | --- | --- | --- |
| [mashtots.jpg](https://commons.wikimedia.org/wiki/File:Yerevan_Mashtots_Avenue_2018.jpg) | Yerevantsi | 2018-04-16 | 2023-11-17, shadow-corrected revision 2023-11-19 | [CC0](https://creativecommons.org/publicdomain/zero/1.0/) |
| [street7.jpg](https://commons.wikimedia.org/wiki/File:Gorgagortsner_street,_Yerevan_02.jpg) | 23artashes | 2024-05-08 | 2024-05-17 | [CC0](https://creativecommons.org/publicdomain/zero/1.0/) |
| [street2.jpg](https://commons.wikimedia.org/wiki/File:Artashisyan_street,_Yerevan_01.jpg) | 23artashes | 2022-03-03 | 2024-02-20 | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| [street3.jpg](https://commons.wikimedia.org/wiki/File:Artashisyan_street,_Yerevan_02.jpg) | 23artashes | 2022-03-03 | 2024-02-20 | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |

CC0 allows adaptation and redistribution. CC BY 4.0 requires credit, license link and indication of changes. Preserve these credits with copies. No model training or automated photogrammetry was performed. All third-party marks and personal rights remain with their holders.

The [Google geo guidelines](https://about.google/brand-resource-center/products-and-services/geo-guidelines/) exclude using Earth output for reconstruction and extracting or tracing Street View. The [Yandex terms](https://yandex.com/legal/maps_termsofuse/en/) and [Panoramas description](https://yandex.com/support/maps/en/concept/panoramas.html) gave no separate production grant for this project. No Google Maps, Earth, Street View or Yandex image, measurement, mesh or tile was used. The [Mapillary license description](https://help.mapillary.com/hc/en-us/articles/115001770409-CC-BY-SA-license-for-open-data) describes share-alike obligations. No Mapillary sequence was verified and included. Reading a provider's terms does not establish coverage, permission for measurement, training, extraction or asset redistribution. Street-level availability on these services remains unverified.

The derived street inventory, coverage table, gap list and map are © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), licensed under [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). The captures and silent video depict work based on that data. Keep this attribution when sharing them. All gameplay images were exported directly from the game canvas except for the labelled opening screen.

## Reproducing the materials

The [material manifest](scripts/materials.json) lists the exact public asset URL, license, local name and SHA-256 for all 17 bundled source images. Run `python3 scripts/materials.py` to verify existing files. Add `--restore` to fetch only missing CC0 originals. A checksum mismatch stops restoration, and local edits are preserved. Run `node scripts/prefilter.mjs` to derive the separate reflection map. The developer photo manifest records the hashes of the four archived thumbnails.


## Mashtots Avenue pilot

[Historical photo register](audit/mashtots.json) · [Building register](docs/mashtots/buildings.csv) · [Pilot cameras](audit/pilot.json) · [Results](docs/mashtots/README.md)

The six photographs of **27 Mesrop Mashtots Avenue** were taken by **Armineaghayan** on 11 September 2015, uploaded to Wikimedia Commons that day, and licensed [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). File pages for each image appear below. The legible number 27 identifies the building entrance. No camera positions for this series were supplied. The model uses geometric observations. Its surfaces contain no extracted photographs.

- [Red stone and stair glazing](https://commons.wikimedia.org/wiki/File:%D5%84%D5%A5%D5%BD%D6%80%D5%B8%D5%BA_%D5%84%D5%A1%D5%B7%D5%BF%D5%B8%D6%81%D5%AB_%D5%BA%D5%B8%D5%B2._27,_ArmAg_(4).JPG) at 13:18:37. Visual observation only. Original not redistributed.
- [Oblique from Pushkin, historic shopfronts, balconies and trees](https://commons.wikimedia.org/wiki/File:%D5%84%D5%A5%D5%BD%D6%80%D5%B8%D5%BA_%D5%84%D5%A1%D5%B7%D5%BF%D5%B8%D6%81%D5%AB_%D5%BA%D5%B8%D5%B2._27,_ArmAg_(2).JPG) at 13:17:16. Comparison copy under CC BY-SA 4.0, pedestrian and vehicle band blurred
- [Masonry around the stairwell](https://commons.wikimedia.org/wiki/File:%D5%84%D5%A5%D5%BD%D6%80%D5%B8%D5%BA_%D5%84%D5%A1%D5%B7%D5%BF%D5%B8%D6%81%D5%AB_%D5%BA%D5%B8%D5%B2._27,_ArmAg_(5).JPG) at 13:18:46. Visual observation only. Original not redistributed.
- [27 transom, panel and right jamb](https://commons.wikimedia.org/wiki/File:%D5%84%D5%A5%D5%BD%D6%80%D5%B8%D5%BA_%D5%84%D5%A1%D5%B7%D5%BF%D5%B8%D6%81%D5%AB_%D5%BA%D5%B8%D5%B2._27,_ArmAg_(6).JPG) at 13:19:16. Visual observation only. Original not redistributed.
- [Portal arch, balcony underside, wires and clipped directional sign](https://commons.wikimedia.org/wiki/File:%D5%84%D5%A5%D5%BD%D6%80%D5%B8%D5%BA_%D5%84%D5%A1%D5%B7%D5%BF%D5%B8%D6%81%D5%AB_%D5%BA%D5%B8%D5%B2._27,_ArmAg_(7).JPG) at 13:19:38. Comparison copy under CC BY-SA 4.0, resized and recompressed, no visible people or vehicles
- [Second oblique view with bus and crossing](https://commons.wikimedia.org/wiki/File:%D5%84%D5%A5%D5%BD%D6%80%D5%B8%D5%BA_%D5%84%D5%A1%D5%B7%D5%BF%D5%B8%D6%81%D5%AB_%D5%BA%D5%B8%D5%B2._27,_ArmAg.JPG) at 13:17:04. Visual observation only. Original not redistributed.

The two comparison copies in `audit/photos` remain under CC BY-SA 4.0. Preserve creator names, source and license links, the changes above and the same license when redistributing adaptations. The 2018 axial view is by Yerevantsi, CC0, credited above. Screenshots are from the local Three.js game. Road, address, building and fixture data are © OpenStreetMap contributors under ODbL 1.0. See the terrain, HDR and material credits above. The pilot ships without external commercial names or logos on its storefronts. The comparison photos may show historic advertising, partially visible shop signs and vehicle emblems. See the [review list](docs/mashtots/README.md) before considering brand placement. No Google, Yandex or third-party game content was extracted.
