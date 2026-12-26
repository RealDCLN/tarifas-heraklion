# Ταρίφας Ηράκλειο — Tarifas Heraklion

A browser taxi game on the **real map of Heraklion, Crete**. You drive a silver cab, passengers wave you down and tell you where they want to go, and you find the way from street signs and memory — there is no GPS. Half driving, half stories that never happened.

**Play online for free:** [tarifas-heraklion.vercel.app](https://tarifas-heraklion.vercel.app) — the Heraklion solo edition hosted on Vercel (no account, no install; Athens is at [/athens](https://tarifas-heraklion.vercel.app/athens)).

> ### This is a fork of [christosporios/tarifas](https://github.com/christosporios/tarifas)
> The original **Ταρίφας** is a taxi game set in **Athens**, made by Christos Porios ([@christosporios](https://github.com/christosporios)). All credit for the game itself — the engine, the writing, the voices, the 3D city, the tools — goes to that project.
>
> This fork adds **Heraklion**: a third city generated from OpenStreetMap and free satellite data with the upstream tools, and makes it the front page. The original Athens map is still playable at [`/athens`](https://tarifas-heraklion.vercel.app/athens). It is not affiliated with or endorsed by the original author.
>
> **Before you reuse or publish anything here, read [CREDITS.md](CREDITS.md).** The upstream repository has no licence file, so the original work remains © its author, all rights reserved; this fork does not grant a licence to it either.

![Το Ταρίφας Ηράκλειο](docs/heraklion.jpg)

## Run it

Requirements: Node 24. Python 3 with `numpy scipy pillow rasterio pyarrow` only if you rebuild the map.

```bash
npm install
npm run dev
```

Open <http://localhost:5180>. On the first run `predev` creates the local database in `.data/db` and cuts the maps into pieces (`tools/pieces.mjs all`); both are ignored by git.

- **Heraklion** — `/` (also reachable at `/her`)
- **Athens** (the original city, kept from upstream) — `/athens` (also `/ath`)
- **Single player / no city server** — add `?alone` to the address, e.g. `http://localhost:5180/?alone`. Driving, passengers, rides and tips all work without anything else.
- **With other players (the city server)** — in a second terminal: `npm run city` (Heraklion, port 5181; `CITY_ID=athens npm run city` for Athens on 5191). On Windows PowerShell: `$env:CITY_ID='athens'; npm run city`.

No API keys are needed to drive. Keys for passenger conversation, voices, email or payments are optional and listed in [.env.example](.env.example); without them the menu says the talk is closed.

## Features over upstream

This fork is the **Heraklion edition** of [christosporios/tarifas](https://github.com/christosporios/tarifas). Everything below is what it adds or changes over upstream; the upstream credit and licence terms above and in [CREDITS.md](CREDITS.md) are unchanged. The full rebuild recipe, coordinates and pitfalls are in **[docs/heraklion.md](docs/heraklion.md)**; the plan for offering the city upstream is in [docs/upstream-pr.md](docs/upstream-pr.md).

**Heraklion city and map**
- Real Heraklion map generated from OpenStreetMap and free satellite data with the upstream tools: 12 × 12 km around the centre (48 × 48 chunks of 250 m, 1,886 chunks, ~116 MB), 35,038 buildings (24,338 from OpenStreetMap + 10,700 added from Microsoft/Overture outer-house fill), 17.6k street edges, 1,860 addresses, 478 bus stops, 356 traffic lights, 8.7k wooden poles, 168 lane arrows and 3 cinemas; mountains (Psiloritis and the hills to the south), greenery, coast and the small map are generated too.
- **Outer-house fill**: OpenStreetMap building coverage in outer Heraklion is genuinely sparse (the OSM fetch/map filters were not dropping houses); `tools/fetch-houses.py heraklion` downloads Microsoft-found building footprints via Overture Maps (ODbL 1.0, release 2026-12-16.0; requires `pyarrow`) into ignored `data/raw/heraklion/houses.json` (23,278 fetched, 20,551 inside the sheet), and the relaxed general fill in `tools/unmapped.mjs` adds 10,700 houses in sparse outer areas without bloating dense ones (2+ missing within 50 m and ≥50% missing share; any drivable street `e.cls <= 5` within 45 m; 1,799 isolated/scattered and 1,899 >45 m rejected, 565 overlap/given way).
- `src/cities/heraklion/` — city facts, 19 spawn points and a start on the Venetian harbour front (Νεάρχου), famous places, silver cabs, Heraklion colours, `HK` plate prefix, ΔΗΜΟΣ ΗΡΑΚΛΕΙΟΥ dashboard sign, monthly temperatures, hills/greens/avenues/coast data, and minimal Christmas/New Year content (one tree on Eleftherias Square, a lit 25ης Αυγούστου, fireworks from two sites at real ground heights: 1 m at the harbour and 98 m on the Knossos side).
- `tools/heraklion-osm.mjs` and `tools/cities/heraklion.mjs` — cached Overpass download (multiple endpoints with retries) and the city's map-building rules (floor counts from Copernicus, tree density, wooden poles, bus lanes, peaks and 80 curated famous places with verified `about` coordinates; FORTH also has an `entrance`). `tools/fetch-hills.py` has a Heraklion entry (30 km around the centre, N33E024 WorldCover for Psiloritis and the hills), and `tools/planet/heights.py` builds ground/floors without rooftops and fixes Windows UTF-8 reads.
- `tools/coast.mjs` and `tools/build-map.mjs` — city-aware map building with a sea to the **north** (`seaSide: 'north'`) for Heraklion; Athens and Thessaloniki (south) stay unchanged. `build-map.mjs` also accepts `amenity` tags for hospital/university `kind` so those resolve in `places.json`. Multi-city groundwork from the city branch is present (per-city `look.js`/`talk.js`/`doors.js`, heavy-vehicle texts, metro signs, street life/marches, shop-window rendering, temperatures, `tools/cities/` rules and planet scan tools); the fuller Thessaloniki source is kept but Thessaloniki has no built map, so it stays hidden.
- `public/heraklion/map/` is tracked (~116 MB on disk, 112.1 MB of chunks, 1,886 chunk files; new chunk files under `public/heraklion/map/c/` including `c/33_7.bin` from the POI rebuild, updated `places.json` with 80 famous places, and updated `src/cities/heraklion/greens-map.js`, `avenues-map.js`, `public/heraklion/map/poles.bin`), `public/heraklion/pieces/` is generated (2.3 MB), and `public/icons/heraklion.svg` is the generated small-map picture.

**Heraklion gameplay content**
- **Destinations and places**: Heraklion now has a 133-place runtime destinations pool: 80 curated famous rows in `tools/cities/heraklion.mjs` (58 new verified POIs on top of the original 22, each with verified `about` coordinates; FORTH also has `entrance`) plus 55 runtime `PLACES` in `src/cities/heraklion/doors.js` (which also has 8 `TOWARDS` compass entries and 18 `EXTRA` verified non-famous places for directions), wired into `roads.js`. Existing entries are fixed too: Venizeleio Hospital and the University of Crete resolve, City Hall points to Heraklion City Hall with Nea Alikarnassos town hall as its own row, and Central Market/Λαϊκή Αγορά points to Οδός 1866 (stop Σμύρνης) rather than Pateles. Destination selection fixes in `src/game/fares.js` and `src/game/pieces.js` make passengers in sparse/outer areas rotate through nearby places instead of repeating one or two, keep initial/beginner rides short, and let draft/unrecorded cities like Heraklion ask for map landmarks and fall back to map addresses when no recorded doors index exists; `places.json` has 80 famous / 74 landmarks / 1,860 addresses, sample diversity is 26 distinct places in 40 rookie rides from the centre (10 in Karteros, 12 in Knossos; higher ranks hear more), and `src/cities/heraklion/destinations.test.js` covers this.
- **Bus fronts**: the heavy traffic's 18 buses carry the real active urban lines of Αστικό ΚΤΕΛ Ηρακλείου with official numbers and destinations (checked against astiko-irakleiou.gr timetables on 26 Dec 2026; `src/cities/heraklion/look.js`, `look.test.js`). `roads.js` still has `lines: []`: there is no route geometry or per-line stop assignment, so bus routing/frequency in-game remains generic. Coaches and lorry boards are Heraklion-flavoured too.
- **Radio**: `src/cities/heraklion/talk.js` replaces generic stations with 12 verified Heraklion/Cretan stations over HTTPS MP3 plus the shared ΚΑΣΕΤΑ cassette — Flash Κρήτης 95.8, Derti 107.7, Sfera 98.7, Κρήτη FM 101, Μουσικό Κανάλι 105.1, Love Radio 102.8, Ράδιο Ανάμνηση 91, Athletic 104.2, Kiss FM Κρήτης 96.1, Cretaone 102.3, Alpha News 106.2 and ΕΡΤ Ηράκλειο 97.5.
- **Draft passengers and talk**: `talk.js` has one passenger for each voice with Heraklion facts, four dealers and the shared conversation lines, so the game drives and picks up passengers; its own openers, talks, local knowledge/dialect and conversation prompts are still empty and there are no Heraklion recordings yet (`draft: true`). Driving, hails, pickups and tips work without them.

**Heraklion first and fork identity**
- Heraklion is the first city: `/` is Heraklion (also `/her`), Athens moved to `/athens` (also `/ath`), old `/heraklion` links redirect to `/`, and `/` can redirect back to the last city driven. Road signs show Athens↔Heraklion 330 km by sea (via Piraeus, Milos, Santorini) and Thessaloniki↔Heraklion 830 km via Athens. The default city of `npm run city`, the tools and `src/here/node.js` is Heraklion (`CITY_ID=athens` for Athens); the city server is 5181 for Heraklion and 5191 for Athens.
- Every city whose map is present is open to everybody (`lib/cities.ts`, `lib/city.ts`, `app/(game)/layout.tsx`), so Heraklion and Athens need no admin opening; Thessaloniki stays hidden until its map exists.
- Fork name and copy everywhere: **Ταρίφας Ηράκλειο / Tarifas Heraklion** in metadata, JSON-LD, manifest, titles, menu, admin, receipts, emails, clips, Stripe products and the fine pass (`Ταρίφας Ηράκλειο Excellence`, shown as `Excellence` where space is tight with the full name as title). Menu, shut/sale/admin pages and clips use the ΤΑΡΙΦΑΣ / ΗΡΑΚΛΕΙΟ wordmark; `src/links.js` holds the fork URLs (`RealDCLN/tarifas-heraklion`), the footer links to upstream and the fork source, and a contact email appears only from `NEXT_PUBLIC_CONTACT_EMAIL` (default none).
- Per-city receipts and metadata: receipt pages, receipt pictures and metadata use the slip's own city brand and colours (`Ταρίφας Ηράκλειο`, `Ταρίφας Αθήνα`, `Ταρίφας Θεσσαλονίκη`), the receipt header uses a responsive `ΤΑΡΙΦΑΣ` + city-sign lockup, and no city borrows another's share picture. The root page and manifest are Heraklion's; `/athens` has its own metadata, JSON-LD and share card `public/icons/share-athens.jpg`; `/thessaloniki` has its own brand metadata and no share image.
- Fork brand assets and tooling: `app/icon.png`, `app/apple-icon.png`, `app/favicon.ico`, `public/icons/icon-192.png` and `icon-512.png` are regenerated deterministically from tracked `tools/icon.svg` (Heraklion silver cab and ΤΑΡΙΦΑΣ / ΗΡΑΚΛΕΙΟ, no longer upstream artwork) by `node tools/brand.mjs icons`; `node tools/brand.mjs share-athens` draws `public/icons/share-athens.jpg` from the tracked Athens screenshot (`app/(game)/street-wide.avif`) in the site's own fonts; bare `node tools/brand.mjs` does both. Heraklion's `public/icons/share.jpg`, first-page pictures `app/(game)/heraklion-*.avif` and `/odigos` pictures come from the local `data/raw/heraklion/make-images.cjs`; `public/icons/share.jpg` and the `/odigos` pictures replaced upstream's. `docs/upstream/README.md` is the upstream README kept verbatim.

**Solo/public deployment on Vercel**
- `NEXT_PUBLIC_SOLO=1` (the free public solo edition used on Vercel): the game skips the city-server queue and starts driving at once with local traffic and passengers, with no database, no other players, no multiplayer voice radio, no `/admin`, payments, voice conversation or shift logging; `?alone` remains a dev aid (`DEBUG`).
- Solo-aware copy throughout: menu/ABOUT and page metadata, JSON-LD `playMode: SinglePlayer`, `/odigos` how-to-play, `/aporrito` privacy page (solo edition keeps only browser-local data and sends nothing to a server), and receipts/films/errors use the running copy's host from `SITE_URL` instead of `tarifas.cab`.
- Vercel setup: `NEXT_PUBLIC_SOLO=1` and `SITE_URL` are the only env vars for the public site (both public); `.vercelignore` excludes `.venv`; `npm run build` and `predev` run `tools/pieces.mjs all`, which builds pieces for both Heraklion and Athens (including the root-map city) so a fresh clone/Vercel build works. Normal builds still use the city server.
- `.env.example` adds `SITE_URL`, `NEXT_PUBLIC_REPO_URL`, `NEXT_PUBLIC_CONTACT_EMAIL`, `NEXT_PUBLIC_SOLO` and `MAIL_FROM`; mail defaults to `noreply@<SITE_URL host>` (or `MAIL_FROM`), never `hello@tarifas.cab`.

**Fork cleanup, ops and tooling**
- Removed the original author's links and business bits: Twitter/Instagram handles and prompts, the Instagram-follow module (`src/game/follow.js` + test, HUD `O` prompt, menu tow), `hello@tarifas.cab`, the «Διαφημιστείτε» page (`app/(text)/diafimistite`), `public/x.html`, `.claude/` and the upstream `deploy/` scripts; ban contact points to GitHub issues; clip captions use the running host and `#ηράκλειο` instead of `@tarifas.cab`; admin and MCP use `tarifas-heraklion` naming, and MCP instructions/error copy cover Heraklion and Athens.
- Greek pages rewritten for Heraklion: `/odigos` (how to play, solo-aware), `/tarifes` (real meter fares from the Greek gazette; Heraklion distance examples from the Lions, port/KTEL station charge, airport meter + €4 surcharge instead of Athens airport flat fares), `/aporrito`, `/oroi`, `/nea`, plus admin titles/login; `/diafimistite` is gone from footer and sitemap.
- `npm test` runs through `tools/test.mjs`, which defaults `CITY_ID=athens` for upstream's Athens-based tests and also includes `src/cities/*/*.test.js` (Heraklion `look.test.js`, `destinations.test.js` and the `map.test.js` regression suite covering places/landmarks/doors/extras on real streets, arrows/overhead/cinemas, north sea/coast, hills/Psiloritis, spawns, chunk index and graph load); city-dependent and Windows path/line-ending expectations were adapted for Heraklion first. `package.json` is renamed `tarifas-heraklion` with fork repository/homepage/bugs/license metadata and `fetch` (= Heraklion OSM), `map`, `fetch:athens`, `hygiene` scripts; `next.config.ts` normalises Windows paths and adds `heraklion/map` and `heraklion/pieces` to `TOWNS`.
- Public-repo hygiene: `npm run hygiene` (`tools/check-public.mjs`) fails tracked `.env*`/`data`/`.data`/`public/**/pieces` etc. and obvious secret patterns (including absolute Windows user paths); it runs in CI and the upstream sync workflow.
- Quiet Vercel builds: `vercel.json` `ignoreCommand: node tools/ignore-build.mjs` skips all preview/non-production builds and production commits that only touch documentation (`docs/`, any `.md`), workflows (`.github/`) or `tools/ignore-build.mjs`; a real production build happens from `main` only when runtime files change.
- Upstream sync workflow (`.github/workflows/sync-upstream.yml`): every 6 hours (and manually) merges `christosporios/tarifas@main`, then runs hygiene, `npm test` and `npm run build` on the merged tree with the public `NEXT_PUBLIC_SOLO=1`/`SITE_URL`. Only a clean merge passing tests and build is pushed to `main` and `heraklion`; conflicts, failing tests or a failed build block auto-sync and open/comment on an issue labelled `upstream-sync` with the conflicted files/build log. CI (`.github/workflows/tests.yml`) has a `build` job (public check + `npm run build`) and a `test` job running full `npm test` on main pushes and pull requests (gated so mirrored `heraklion` pushes do not run the suite twice), on Ubuntu with Node 24.
- Docs and repo notes added: `AGENTS.md` (subagent, public-safety and push policy, checks), `CREDITS.md` (upstream no-licence statement, fork additions, data/assets credits), `docs/heraklion.md`, `docs/upstream-pr.md`, `docs/upstream/README.md` verbatim, a fork note atop `docs/multiplayer.md`, and `docs/heraklion.jpg` as the README hero.

**What is deliberately simpler than Athens** (see [docs/heraklion.md](docs/heraklion.md#honest-limits-what-is-simpler-than-athens)): no hand-modelled landmarks, no custom squares/quarters/statues, no marches/markets/police checks/street closures, no bus routes on the road (`heavy.buses` in `look.js` shows the 18 real urban line fronts of Αστικό ΚΤΕΛ Ηρακλείου, but `roads.js` has `lines: []`, so there is no route geometry or per-line stop assignment and bus routing/frequency is still generic), no metro, no finished passenger dialogue of its own (only a draft `talk.js`) and no recorded voices for Heraklion, no forbidden-turn data for the GPS, and several optional Athens map layers are not built (bans, yards, beyond, dividers, halfup, levels, aside, rim, more, known). The paid-pass / advertising / admin-on-other-hosts features inherited from upstream are still in the code but off unless you configure them; the original's advertising sales page is gone.

**Later, upstream:** the long-term plan is to offer Heraklion to the original repository as a third city, once it is more complete. [docs/upstream-pr.md](docs/upstream-pr.md) lists what belongs in that pull request, what is fork-only polish that must stay here, and the gaps to close first (voices, landmarks, life of the streets, extra map layers).

## Rebuild the Heraklion map

Everything is scripted; about 8 minutes on a 16-thread machine. In PowerShell from the repo root:

```powershell
$env:CITY_ID = "heraklion"
$py = ".\.venv\Scripts\python.exe"      # numpy scipy pillow rasterio pyarrow

node tools/heraklion-osm.mjs                      # OSM data via Overpass (~2 min, cached in data/raw/heraklion)
& $py tools/fetch-houses.py heraklion             # Microsoft/Overture outer houses -> data/raw/heraklion/houses.json (~30 s)
& $py tools/planet/heights.py data/raw/heraklion 35.339 25.133 -6000 -1750 48 48   # ground + floor guesses, prints FLOORS
node tools/build-map.mjs                          # the map: public/heraklion/map (~3 min; wipes and rewrites it)
node tools/small-map.mjs                          # coast.js + public/icons/heraklion.svg
& $py tools/fetch-hills.py                        # cover.png, hills.f32, hill pictures (ESA WorldCover + Terrarium)
node tools/hills.mjs
node tools/greens.mjs
node tools/poles.mjs
node tools/avenues.mjs
node tools/pieces.mjs                             # pieces the page streams
```

`node tools/build-map.mjs` wipes and rewrites `public/heraklion/map/`; run the overlay steps after it to restore `poles.bin`, `greens-map.js` and `avenues-map.js`. `data/raw/` and `public/heraklion/pieces/` are ignored by git; `public/heraklion/map/` and `src/cities/heraklion/` are tracked so that a fresh clone can play Heraklion without rebuilding. Details, coordinates and what each tool does are in [docs/heraklion.md](docs/heraklion.md).

## Publish it

The game is a Next.js server plus, for other players, a small WebSocket city server. It cannot be a static site (GitHub Pages). The simplest public setup is one small Linux box with Node 24 and a TLS reverse proxy:

```bash
npm ci
npm run build                      # creates .data/db, pieces for both maps, the Next build
SITE_URL=https://taxi.example.com NEXT_PUBLIC_REPO_URL=https://github.com/RealDCLN/tarifas-heraklion npm start &   # web on 127.0.0.1:5180
npm run city &                     # Heraklion city server on 127.0.0.1:5181 (WebSocket path /city)
```

- Reverse-proxy `https://taxi.example.com` to `127.0.0.1:5180`, and the path `/city` (WebSockets) to `127.0.0.1:5181`. Caddy does both in a few lines (`handle_path /city* { reverse_proxy 127.0.0.1:5181 }` before the main `reverse_proxy 127.0.0.1:5180`). The browser finds the city server at `/city` on the same host when the page is served over HTTPS (`src/game/line.js`).
- The database is the folder `.data/db` next to the app (no setup); keep it on a persistent disk and back it up. Optionally set `DATABASE_URL` for Postgres.
- Give `.env` (or the process environment) `SITE_URL`, `NEXT_PUBLIC_REPO_URL` (defaults to `https://github.com/RealDCLN/tarifas-heraklion`), `ADMIN_PASSWORD` if you want `/admin`, and optionally keys from `.env.example` for conversation, mail or payments. Without the city server visitors reach the menu but cannot start a shift. (`?alone` solo mode is a development aid: it only works in a development build or with `NEXT_PUBLIC_DEBUG=1`, see `DEBUG` in `src/main.js`.)
- A Vercel-only setup is enough for a free public site in **solo mode**: set `NEXT_PUBLIC_SOLO=1` and `SITE_URL` (e.g. `https://tarifas-heraklion.vercel.app`) in the Vercel project (Settings → Environment Variables) before building. The game then starts driving at once with local traffic and passengers, with no city server and no database; other players, the multiplayer voice radio, `/admin`, payments, conversation and shift logging stay off. Without `NEXT_PUBLIC_SOLO=1` the game expects the city server at `/city` (as above), and a plain Vercel deployment without it stops at the menu. Upstream's `deploy/` scripts for their droplet were removed from this fork.
- **Push policy:** after each completed and verified batch, commit and push BOTH `main` and `heraklion` together immediately; never leave finished work only on local `main` or only on `heraklion`, and never let the branches diverge. Batch per completed verified unit (group one finished change's files in one commit) to keep Vercel deployments meaningful; do not push half-finished or unverified work, but do not hold a finished verified batch for other agents still running. Multiple agents may work concurrently while the coordinator commits and pushes each completed batch promptly. Preview/non-production builds are skipped and docs-only production commits (`docs/`, any `.md`, `.github/` or `tools/ignore-build.mjs`) do not deploy; `main` is what Vercel deploys when runtime files change.

Before making the repository public, check that no `.env*` file, `.data/`, `data/raw/`, `.venv/`, `node_modules/` or `.next/` is committed (`git status --ignored`), and read [CREDITS.md](CREDITS.md) about the upstream licence.

## Tests

Upstream's test suite covers the engine, the city server, the tools and both cities' data. Many upstream tests assume Athens is the loaded city (`CITY_ID=athens`), so `npm test` runs the suite through `tools/test.mjs`, which sets `CITY_ID=athens` for you:

```powershell
npm test
```

The full suite passes on Windows with Node 24 through `npm test` (the count grows as fork tests such as `src/cities/heraklion/look.test.js`, `destinations.test.js` and `map.test.js` are added) after the 26 Dec 2026 upstream merge. City-dependent expectations (the first city is Heraklion) and Windows path/line-ending issues in upstream tests were fixed for this fork; the few tests that read removed `deploy/` scripts were rewritten. `npm run hygiene` (also run by CI) refuses tracked private/generated files and obvious secrets; see [AGENTS.md](AGENTS.md) for the public-repo rules. CI (`.github/workflows/tests.yml`) runs the public-repo check and `npm run build` in its `build` job, and full `npm test` in its `test` job on main pushes and pull requests (not twice for mirrored `heraklion` pushes), on Ubuntu with Node 24.

## Credits and licence

See [CREDITS.md](CREDITS.md). In short: the game is © Christos Porios and the upstream contributors, with no licence declared upstream; the Heraklion additions are by this fork's author; the map data is © OpenStreetMap contributors (ODbL), elevation © Copernicus/DLR/Airbus and Mapzen, land cover © ESA WorldCover (CC BY 4.0). Upstream README: [docs/upstream/README.md](docs/upstream/README.md).
