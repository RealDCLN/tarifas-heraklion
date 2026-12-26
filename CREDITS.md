# Credits, provenance and licences

## The game this is a fork of

**Ταρίφας** (Tarifas) — the original browser taxi game set in Athens — is by **Christos Porios** ([@christosporios](https://github.com/christosporios)):
<https://github.com/christosporios/tarifas>

This repository is a fork of it, made for Heraklion, Crete. It is not affiliated with or endorsed by the original author. Almost all of the engine, the game logic, the writing, the voices, the models and the visual design come from the upstream repository; the Heraklion edition adds the city and the changes listed in the [README](README.md). Upstream's Thessaloniki (built map, street speech, marches) and real-car models arrived in the 26 December 2026 merge and remain upstream work.

The fork is its own independent Heraklion edition, not a pending upstream contribution: its draft upstream pull request (#417) was closed without being merged. Later upstream work arrives through the automated overlay sync described in [docs/upstream-sync.md](docs/upstream-sync.md), and upstream's attribution stays here.

**Upstream licence: none was declared.** As of 26 December 2026 the upstream repository has no `LICENSE` file, which means the code and assets there remain © their authors with all rights reserved. Forking on GitHub is allowed by GitHub's terms, but if you plan to publish, redistribute or commercialise this fork beyond what GitHub's terms allow, ask the original author for permission or a licence first. If you do not have it, do not present the original's brand, artwork or recorded voices as your own.

`package.json` says `UNLICENSED` for that reason: this fork does not grant a licence to the upstream work either.

## What this fork adds

- The Heraklion map, built from open data by the upstream tools: `tools/heraklion-osm.mjs`, `tools/fetch-houses.py heraklion`, `tools/unmapped.mjs`, `tools/cities/heraklion.mjs` (including the curated famous-place list, direction-board places/avenue rules, OSM street-name fixes, grove tree mix, Venetian harbour berth and opt-in `calm` hill-street smoothing), `src/cities/heraklion/` (including `doors.js` destinations and the five neighbourhood rings in `quarters.js`), `app/(game)/heraklion/page.tsx` (redirects to `/`) and `public/heraklion/`, plus the north-facing sea support in `tools/coast.mjs` and `tools/build-map.mjs` and the opt-in ground-smoothing utility in `tools/gentle.mjs`/`tools/build-map.mjs`. See [docs/heraklion.md](docs/heraklion.md).
- Fork brand artwork and tooling: `tools/icon.svg` (the fork's Heraklion cab and ΤΑΡΙΦΑΣ / ΗΡΑΚΛΕΙΟ logo) and `tools/brand.mjs`, which draws the app/PWA icons and favicon from it and the Athens share card `public/icons/share-athens.jpg` over the tracked Athens screenshot. The Heraklion share card (`public/icons/share.jpg`), first-page pictures and `/odigos` pictures come from the local `data/raw/heraklion/make-images.cjs`.
- Heraklion street content and audio: the curated real shop/business list and shop boards (`tools/cities/heraklion-shops-data.mjs`, `tools/cities/heraklion-shops.mjs`), street life and Christmas decorations (`src/cities/heraklion/life.js`), weekly markets/night checks/bells, the draft passenger talk and Cretan dialect (`src/cities/heraklion/talk.js`), the map "you are here" locator (`src/ui/locate.js`) and generated Greek place-name and line clips (`public/voices/heraklion/`, `tools/heraklion-voice-names.py`).
- Removing the original author's social accounts, contact address, advertising page and server scripts, making Heraklion the first city, and adding this attribution.
- The overlay upstream sync (`tools/fork/sync.mjs`, `tools/fork/overlay.json`, `tools/fork/resolve/*.mjs`, `.github/workflows/sync-upstream.yml`), which merges new upstream work into `main` without rebasing and keeps Heraklion-first, the solo edition, fork cleanup and attribution; see [docs/upstream-sync.md](docs/upstream-sync.md).
- These additions are offered under the same terms as the upstream work (no separate licence).

## Data and assets

The map and the 3D city are generated from third-party sources. Their attribution notices are kept here and in the game's footer ("Χάρτης © OpenStreetMap contributors, Microsoft, ESA WorldCover"). Outer house footprints missing from OpenStreetMap come from Microsoft building data via Overture Maps (ODbL 1.0, Overture release 2026-12-16.0).

| What | Source | Licence |
| --- | --- | --- |
| Streets, buildings, addresses, bus stops, coast, boundaries | © OpenStreetMap contributors — <https://www.openstreetmap.org/copyright> | ODbL 1.0 |
| Curated Heraklion famous places and destinations (`tools/cities/heraklion.mjs` famous list, `src/cities/heraklion/doors.js`) | compiled by this fork from OpenStreetMap and public official sources (municipal, hospital, university and service sites), with coordinates checked against OpenStreetMap | OSM-derived facts © OpenStreetMap contributors, ODbL 1.0; fork-curated selection |
| Curated Heraklion shops and businesses (`tools/cities/heraklion-shops-data.mjs`) | compiled by this fork from OpenStreetMap and official business sites/directories checked on 2026-12-26 (each entry carries its source URL); OSM data © OpenStreetMap contributors | OSM-derived facts © OpenStreetMap contributors, ODbL 1.0; fork-curated selection |
| Curated Heraklion map details: direction-board places and avenue rules (`signs`), OSM street-name corrections (`spelt`), grove tree mix and Venetian harbour berth (`boats.rich`) in `tools/cities/heraklion.mjs`, and the five neighbourhood rings in `src/cities/heraklion/quarters.js` | compiled by this fork from OpenStreetMap and public maps/street information checked on 2026-12-26 (street-name fixes follow the OSM ways and their other spellings; the quarter rings, paint, awnings and dish hints are fork-curated) | OSM-derived facts © OpenStreetMap contributors, ODbL 1.0; fork-curated selection |
| Generated place-name and line clips in `public/voices/heraklion/` (826 MP3 clips + `names.json` + `lines.json`, made 2026-12-26; separate from upstream's `public/spoken/`) | generated by `tools/heraklion-voice-names.py` with the gTTS Greek and English (en-GB) voices (Google Translate text-to-speech; ffmpeg 24 kHz, 32 kbps mono MP3) | generated for this fork and offered under the fork's terms (no separate licence); base TTS from gTTS / Google Translate |
| Thessaloniki map and city content in `public/thessaloniki/`, `src/cities/thessaloniki/` (map, `asked.json`, `said.json`, `turns.json`, `turns-made.json`, `march.js` and tests) | built by the upstream author with the upstream tools from OpenStreetMap and open data; map data © OpenStreetMap contributors | ODbL 1.0 for the map data; upstream assets, no separate licence |
| Real car models in `public/cars/` (86 models, 344 `.bin` files) and their drawings in `tools/cars/**` | generated by upstream's `tools/cars.mjs` from the drawings in `tools/cars/**` | upstream assets, no separate licence |
| Missing outer house footprints (Heraklion and the southern Athens suburbs) | Microsoft building footprints via Overture Maps buildings (release 2026-12-16.0) — <https://overturemaps.org> | ODbL 1.0 |
| Ground elevation (surface model) | Copernicus DEM GLO-30, © DLR e.V. / Airbus, provided under COPERNICUS by the EU and ESA | free to use with attribution |
| Elevation tiles for the hills | Mapzen Terrarium on AWS Open Data | free to use with attribution |
| Land cover (greens, hills colouring) | ESA WorldCover 2021, made from Sentinel-1 and Sentinel-2 data — <https://esa-worldcover.org> | CC BY 4.0 |
| Textures / photographs of walls, roads, pavements (from upstream) | ambientCG, Poly Haven via upstream tools | CC0 |
| Icons of sharing apps (from upstream) | Simple Icons | CC0 |
| Upstream voices and recordings in `public/voices` and `public/spoken` | generated by the upstream author with ElevenLabs voices and recorded Greek lines; `public/spoken` has 11,584 clips (3,507 added in the 26 Dec 2026 merge, including Thessaloniki's street turns, destination asks and marches); some may come from other contributors to upstream | upstream assets, no separate licence |

## Assets still carried over from upstream

These files still belong to the upstream project's design and are kept only so that the original game continues to work:

- The name "Ταρίφας" and the original "ΤΑΡΙ / ΦΑΣ" wordmark (redrawn in the fork's `tools/icon.svg` as ΤΑΡΙΦΑΣ / ΗΡΑΚΛΕΙΟ), used here as the base of this fork's name **Tarifas Heraklion (Ταρίφας Ηράκλειο)** under the upstream author's credit.
- `public/voices/`, `public/spoken/` (11,584 recordings, ~131 MiB on disk, including Thessaloniki's turns, asks and marches) and `public/cars/` (86 real car models, 344 `.bin` files); `public/photo/` textures; `public/icons/south.svg`, `public/icons/thessaloniki.svg`; `public/thessaloniki/` (the built Thessaloniki map; its `pieces/` are generated and ignored); `public/cab/`, `public/levels/`, `public/map/`, `public/south/` (the Athens map and its generated files); `lib/fonts/` (Commissioner, Oi and other fonts used by upstream — check their own licences before redistribution).
- `app/(game)/street-tall.avif`, `street-wide.avif`, `xmas-tall.avif`, `xmas-wide.avif` (screenshots of the Athens game) and `app/(text)/odigos/cabs.avif`, `rain.avif` were replaced or kept as upstream; `public/icons/share.jpg`, `app/icon.png`, `app/apple-icon.png`, `app/favicon.ico` and `public/icons/icon-192.png`, `icon-512.png` were replaced for this fork. `tools/icon.svg` is the fork's own artwork (no longer upstream's); `tools/brand.mjs` rasterises it into the icons and draws `public/icons/share-athens.jpg` over the tracked upstream Athens screenshot, while `public/icons/share.jpg` is made locally by `data/raw/heraklion/make-images.cjs`.
- The original README is kept verbatim in [docs/upstream/README.md](docs/upstream/README.md) (refreshed from `upstream/main` on 26 Dec 2026); [docs/multiplayer.md](docs/multiplayer.md) is the upstream technical note about the city server, written for the original site.

If you are the original author and want something removed or credited differently, please open an issue in this repository.
