# Heraklion

Heraklion is the first city of this fork of [christosporios/tarifas](https://github.com/christosporios/tarifas), made from OpenStreetMap and free satellite data without modelling a building by hand.
This note says how the game is made, what was done for Heraklion, and how to run or rebuild it. For credits and licences see [../CREDITS.md](../CREDITS.md).

## How the game is put together

The game is a browser taxi game (Three.js + Next.js). Everything in the 3D city is generated from data, in this order:

| Step | Tool | What it makes |
| --- | --- | --- |
| 1. Street and house data | `tools/heraklion-osm.mjs` + `tools/fetch-houses.py heraklion` (Athens: `tools/fetch-osm.mjs`; a whole planet scan: `tools/planet/`) | `data/raw/heraklion/*.json` — roads, buildings, addresses, parks, trees, bus stops, coast, municipality outline; plus `houses.json` with Microsoft/Overture building footprints for outer houses OpenStreetMap lacks |
| 2. Ground and floors | `tools/planet/heights.py` | `data/raw/heraklion/ground.bin` (ground without rooftops, on the 25 m grid) and a letter per 250 m square saying how many floors houses there have (pasted into `tools/cities/heraklion.mjs` as `FLOORS`) |
| 3. The map | `node tools/build-map.mjs` (Heraklion is the default city; `CITY_ID=athens` for Athens) | `public/heraklion/map/`: `graph.json` (drivable streets), `height.bin`, `places.json` (addresses, landmarks, famous places), `rail.json`, `stops.json`, `boats.json`, `far.bin`, and `c/<i>_<j>.bin` (1886 chunks of 250 m: surfaces, kerbs, houses, trees, cars, signs, lamps) |
| 4. Extras laid over the map (not baked into it) | `small-map.mjs`, `fetch-hills.py` + `hills.mjs`, `greens.mjs`, `poles.mjs`, `avenues.mjs` | `coast.js` and the small map icon, the mountain backdrop (Psiloritis…), wild trees and bushes, wooden poles, lane arrows and cinemas |
| 5. Pieces | `node tools/pieces.mjs` | `public/heraklion/pieces/` — the map cut into what a page loads near the cab (2.3 MB) |

The page then streams pieces around the cab. Shared code (`src/`) never names Athens: it asks `CITY` (`src/cities/heraklion/city.js`) and `ROADS` (`src/cities/heraklion/roads.js`) from `#here`, looks (`look.js`), ground overlays (`ground.js`) and streets from `#ground`. What the map tools need to know that OpenStreetMap does not say lives in `tools/cities/<id>.mjs`.

## What is in this fork for Heraklion

New files:

- `src/cities/heraklion/` — `city.js` (where it is, sheet size, colours, plates, heart), `roads.js` (start, spawns; `lines` is empty, the known destinations come from `doors.js`), `doors.js` and `destinations.test.js` (55 runtime `PLACES` — universities, hospitals, museums, harbour/airport/walls, squares, parks, neighbourhoods — plus 8 `TOWARDS` compass entries and 18 `EXTRA` verified non-famous places for directions; together with the 80 map famous rows they make the 133-place runtime pool), `ground.js`, `look.js` (bus fronts: the 18 active urban lines of Αστικό ΚΤΕΛ Ηρακλείου), `look.test.js`, `map.test.js` (map regression: places/landmarks/doors/extras on real streets, arrows/overhead/cinemas, north sea/coast, hills/Psiloritis, spawns, chunk index and graph load), `life.js`, `march.js`, `metro.js`, `enter*.js`, `game.js`, `map.js`, `worker.js`, `coast.js`, `greens-map.js`, `avenues-map.js`, `hills/`, and `talk.js` (draft passengers, dealers, rank and 12 verified Heraklion/Cretan radio stations plus the shared ΚΑΣΕΤΑ cassette).
- `tools/cities/heraklion.mjs` — map-building rules: 80 curated famous places (58 new verified POIs with `about` coordinates; FORTH also `entrance`), trees, bus lane letters, `FLOORS`, signs.
- `tools/heraklion-osm.mjs` — downloads the raw OSM data for Heraklion into `data/raw/heraklion/`.
- `tools/brand.mjs` and `tools/icon.svg` — the tracked fork brand generator and its Heraklion icon artwork (silver cab and ΤΑΡΙΦΑΣ / ΗΡΑΚΛΕΙΟ, no longer upstream's): `node tools/brand.mjs icons` draws `app/icon.png`, `app/apple-icon.png`, `app/favicon.ico`, `public/icons/icon-192.png` and `icon-512.png`; `node tools/brand.mjs share-athens` draws the Athens share card `public/icons/share-athens.jpg`; bare `node tools/brand.mjs` does both.
- `app/(game)/page.tsx` — the first page, showing Heraklion; `app/(game)/athens/page.tsx` — the original Athens game with its own metadata and share card `public/icons/share-athens.jpg`; `app/(game)/heraklion/page.tsx` — redirects old `/heraklion` links to `/`.
- `public/heraklion/` (map tracked, pieces generated), `public/icons/heraklion.svg`, `public/icons/share-athens.jpg`, `docs/heraklion.md`, `CREDITS.md`.

Shared files changed:

- `src/cities/signs.js` — **Heraklion is `FIRST`** at `/`; Athens is at `/athens`; Thessaloniki stays at `/thessaloniki` (hidden until its map exists). Road signs: 330 km by sea to Athens, 830 km via Athens to Thessaloniki.
- `src/here/node.js` — default city of the tools and of the city server is Heraklion (`CITY_ID=athens` to go back).
- `src/cities/all.js`, `src/cities/load.js`, `src/links.js` (fork URLs), `lib/site.ts` (Heraklion title, description, share picture `public/icons/share.jpg`; contact address from the environment only).
- `lib/cities.ts` — a city with its map is open to everybody (so Heraklion and Athens work without opening anything in `/admin`).
- `app/(game)/layout.tsx`, `app/manifest.ts`, `app/sitemap.ts` — Heraklion first page, icons and share card of this fork.
- `tools/coast.mjs` + `tools/build-map.mjs` — the sea can be north of the coast (`seaSide: 'north'` in `city.js`), as it is in Heraklion; Athens and Thessaloniki are unchanged (the coast line is always walked west→east, which they already were). `build-map.mjs` accepts `amenity` tags for hospital/university `kind` so those places resolve in `places.json`.
- `tools/small-map.mjs` — a `heraklion` entry for the sea edge of the small map.
- `tools/fetch-hills.py` — a `heraklion` entry (30 km around the centre, N33E024 WorldCover tile); `tools/planet/heights.py` — UTF-8 JSON read (Windows).
- `tools/fetch-houses.py` — now takes `heraklion` or `athens` (default `athens`): downloads Microsoft-found building footprints via Overture Maps (ODbL 1.0, release 2026-12-16.0; requires `pyarrow`) into `data/raw/<city>/houses.json` (Heraklion: 23,278 fetched, 20,551 inside the sheet). `tools/unmapped.mjs`'s general fill was relaxed (cluster of 2+ missing houses within 50 m and ≥50% missing share; any drivable street `e.cls <= 5` within 45 m) to recover sparse outer Heraklion houses without bloating dense areas.
- Fork cleanup: the original author's Twitter/Instagram handles and in-game prompts, `hello@tarifas.cab`, the «Διαφημιστείτε» page, `public/x.html`, `.claude/` and the upstream server scripts `deploy/` were removed. `src/game/follow.js` and `src/links.js` replace the Instagram-follow machinery with fork links; receipts, films and error messages print the host of the copy that runs (no `tarifas.cab`), and receipts and metadata carry the city's own brand (`Ταρίφας Ηράκλειο`, `Ταρίφας Αθήνα`). The app/PWA icons, manifest icons and favicon are drawn from the tracked `tools/icon.svg` (fork artwork, no longer upstream's) by `tools/brand.mjs`, which also draws the Athens share card `public/icons/share-athens.jpg`; the Heraklion share card (`public/icons/share.jpg`), first-page pictures and the two pictures of `/odigos` are generated by the local `data/raw/heraklion/make-images.cjs`. The original README is kept at `docs/upstream/README.md`.

Details that are easy to get wrong when adding another city:

- The centre of the world is the Morosini Fountain / Eleftherias Square area: `lat 35.339, lon 25.133`, sheet `x -6000..6000, z -1750..10250` (48×48 chunks of 250 m, 12×12 km; sea to the north, Knossos to the south, airport and Nea Alikarnassos to the east, Gazi/Ammoudara to the west).
- Heraklion's sea is **north** of the coast. `sea()` in `tools/coast.mjs` assumed a southern sea; `CITY.seaSide = 'north'` fixes the closing of the sea ring. Without it the whole city was "wet" and levelled to sea height.
- `tools/planet/heights.py` could not fit how much rooftops raise the Copernicus surface (`share` was NaN: few houses have `building:levels`), so it falls back to 0.8 and clamps the factor to 0.15..1.25. `ground.bin` is the surface minus the houses OpenStreetMap knows.
- Heraklion's outer OpenStreetMap building coverage is genuinely sparse; the existing OSM fetch/map filters were not dropping houses. `tools/fetch-houses.py heraklion` fetches Microsoft/Overture footprints into ignored `data/raw/heraklion/houses.json` (23,278 fetched, 20,551 inside the sheet) and `tools/unmapped.mjs` adds 10,700 of them (1,799 isolated/scattered rejected, 1,899 >45 m from a street rejected, 565 overlap/given way), bringing the map to 35,038 buildings (24,338 OSM + 10,700 added). Examples: within 150 m of the Ulof Palme line 216 → 697 houses (southern half 1 → 314), outer south z ≥ 3000 514 → 5,764, farther south z ≥ 5000 95 → 2,988, beyond 2 km of the centre 6,364 → 17,049.
- The shared code imports `LOOK.life` (including `life.xmas` with at least one tree or a boat, and `life.strolls`, else Christmas crashes with an empty list), `LOOK.march` (`{ banners: [], placards: [], bigs: [], flags: [] }`) and `LOOK.metro` (an empty sign) even in a city that has none of them. These are in `life.js`, `march.js`, `metro.js`.
- `GROUND.works` needs every list (`BOARDS, LINES, NAMES, RINGS, SPRAYS, THINGS, WORDS`), `GROUND.yards` needs its four keys — the empty shapes are in `ground.js`.
- `roads.js` places the shift start at `{ x: 255, z: -363, street: 'Νεάρχου' }` on the Venetian harbour front; `SPAWNS` are 19 well-known places beside main streets, checked against `graph.json`.
- `life.js` fireworks use real ground heights: 1 m at the harbour and 98 m on the Knossos side.
- Destinations: `tools/cities/heraklion.mjs` has 80 famous rows (58 new curated POIs with verified `about` coordinates; FORTH also `entrance`) and `src/cities/heraklion/doors.js` has 55 runtime `PLACES`, 8 `TOWARDS` compass entries and 18 `EXTRA` verified non-famous places for directions — a 133-place runtime pool. `places.json` has 80 famous / 74 landmarks / 1,860 addresses. Fixed entries: Venizeleio Hospital and University of Crete resolve; City Hall is Heraklion City Hall with Nea Alikarnassos town hall as its own row; Central Market/Λαϊκή Αγορά points to Οδός 1866 (stop Σμύρνης), not the Pateles plot. Sample diversity: 40 rookie rides give 26 distinct places from the centre, 10 from Karteros, 12 from Knossos; higher ranks hear more. The final POI rebuild changed only `places.json` and `c/33_7.bin` relative to the houses baseline.

## Run it

From the repository root, in PowerShell:

```powershell
# make sure Node 24 is on PATH, e.g. $env:Path = "<folder with Node 24>;$env:Path"
npm install
npm run dev
```

then open <http://localhost:5180/> (Heraklion) or <http://localhost:5180/athens> (the original city). Add `?alone` to play without the city server (single player): <http://localhost:5180/?alone>.

`npm run dev` first runs `predev` (`node tools/db.mjs` and `node tools/pieces.mjs all`): it creates the local database in `.data/db` (ignored by git) and cuts pieces for both maps. That needs the maps in `public/heraklion/map` and `public/map` (both tracked).

The city server for other players is `npm run city` (Heraklion, port 5181); `CITY_ID=athens npm run city` starts the Athens one on 5191. On a public server, put the real address in `SITE_URL` and the repository URL in `NEXT_PUBLIC_REPO_URL` (menu footer, issue links and receipts use them), see `.env.example`.

## Rebuild the map

Everything is scripted; about 8 minutes on this machine (16 threads). From the repo root in PowerShell:

```powershell
$env:CITY_ID = "heraklion"             # the default city of this fork; kept here to be explicit
$py = ".\.venv\Scripts\python.exe"      # numpy scipy pillow rasterio pyarrow

# 1. OSM (~2 min, Overpass, cached in data/raw/heraklion) + outer houses (~30 s, Overture/Microsoft)
node tools/heraklion-osm.mjs
& $py tools/fetch-houses.py heraklion

# 2. Ground + floor guesses (~30 s, downloads one Copernicus DSM tile; prints FLOORS to stdout)
& $py tools/planet/heights.py data/raw/heraklion 35.339 25.133 -6000 -1750 48 48

# 3. The map (~3 min, 1886 chunks; wipes and rewrites public/heraklion/map)
node tools/build-map.mjs

# 4. Things laid over the map (seconds each; hills needs the two Python fetches)
node tools/small-map.mjs
& $py tools/fetch-hills.py            # ESA WorldCover + Terrarium heights -> cover.png, hills.f32, hills/*.avif
node tools/hills.mjs
node tools/greens.mjs
node tools/poles.mjs
node tools/avenues.mjs

# 5. Pieces for the page
node tools/pieces.mjs
```

`build-map.mjs` wipes `public/heraklion/map/`; run the overlay steps `poles.mjs`, `greens.mjs` and `avenues.mjs` after it to restore `poles.bin`, `greens-map.js` and `avenues-map.js`.

If the floor letters printed by `heights.py` change (the data changed), paste them into `FLOORS` in `tools/cities/heraklion.mjs`.

The icons and Athens share card are tracked and regenerated deterministically: `node tools/brand.mjs icons` redraws `app/icon.png`, `app/apple-icon.png`, `app/favicon.ico`, `public/icons/icon-192.png` and `icon-512.png` from `tools/icon.svg`; `node tools/brand.mjs share-athens` redraws `public/icons/share-athens.jpg` from the tracked Athens screenshot; bare `node tools/brand.mjs` does both. The Heraklion first-page pictures, `public/icons/share.jpg` share card and the two pictures of `/odigos` still come from `node data/raw/heraklion/make-images.cjs` (takes screenshots from `data/raw/heraklion/shots/`).

Tools that Athens has and Heraklion does not use yet: `fetch-bans.py` + `bans.mjs` (forbidden turns for the GPS), `fetch-yards.py` + `yards.mjs` (fences, schoolyards), `fetch-beyond.py` + `beyond.mjs` (houses just outside the sheet), `dividers.mjs` (`divided` is empty), `aside.mjs`, `halfup.mjs`, `levels.mjs`, `rim.mjs`, `more.mjs`, `known.mjs`. None of them is needed to drive; each is a separate optional layer.

## Honest limits (what is simpler than Athens)

- No hand-modelled landmarks (Knossos, the Venetian walls and harbour, the Archaeological Museum are real footprints from OSM but just ordinary generated houses/walls); no custom squares, quarters or statues; no marches, markets, police checks or street closures.
- Bus fronts show the 18 active urban lines of Αστικό ΚΤΕΛ Ηρακλείου (`heavy.buses` in `look.js`, official numbers and destinations checked against astiko-irakleiou.gr timetables on 26 Dec 2026; `look.test.js`), but there are no bus lines on the road: `roads.js` has `lines: []`, so there is no route geometry or per-line stop assignment and bus routing/frequency in-game is still generic; no metro.
- 133 runtime destinations exist (80 curated famous map rows + 55 `doors.js` places, plus 8 directions and 18 extra non-famous direction places), and the selection fixes in `fares.js`/`pieces.js` rotate through nearby places in sparse/outer areas, keep beginner rides short and let draft cities like Heraklion ask for map landmarks and addresses without recordings; the talk itself is still a draft: since upstream moved each city's words to `src/cities/<id>/talk.js`, `src/cities/heraklion/talk.js` has one passenger for each voice, four dealers, the shared conversation lines and a city-specific radio (12 verified Heraklion/Cretan stations over HTTPS MP3 plus the shared ΚΑΣΕΤΑ cassette), while its own openers, talks and local knowledge are still empty and there are no Heraklion recordings or conversation prompts yet. Driving, hails, pickups and tips work without them, in solo mode and with the city server. No recorded voices for Heraklion either; without keys the menu says talking is closed.
- Icons/pictures are new for the fork (app/manifest icons from `tools/icon.svg` via `tools/brand.mjs`; the small map `public/icons/heraklion.svg` is generated).
- 35,038 buildings (24,338 from OpenStreetMap + 10,700 from the Microsoft/Overture outer-house fill) in `public/heraklion/map` — ~116 MB on disk (112.1 MB of chunks, 1886 chunk files), 2.3 MB of generated pieces.
- The paid passes, adverts, admin and MCP features inherited from upstream are still in the code; the original author's sales page and links are gone, and without their keys/Stripe settings those features stay invisible.
