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

Requirements: Node 24. Python 3 with `numpy scipy pillow rasterio` only if you rebuild the map.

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

## What this fork changed

**Heraklion**
- The Heraklion map from OpenStreetMap: 12 × 12 km around the centre (48 × 48 chunks of 250 m, 1,879 chunks, ~110 MB), 24.5k houses, 17.6k street edges, 1,860 addresses, 478 bus stops, 356 traffic lights, 8.7k wooden poles, 168 lane arrows and 3 cinemas. Mountains (Psiloritis and the hills to the south), greenery, the small map and coast are generated too.
- `src/cities/heraklion/` — city facts, 19 spawn points and a start on the Venetian harbour front (Νεάρχου), famous places, look, colours, plate prefix `HK`.
- `tools/heraklion-osm.mjs` and `tools/cities/heraklion.mjs` — the raw data download and the city's map-building rules (floor counts from Copernicus, trees, bus lanes, famous places).
- `tools/coast.mjs` — a coast with the sea to the **north** (`seaSide: 'north'`), as Heraklion has; Athens and Thessaloniki (south) are unchanged.
- Full recipe and the pitfalls: **[docs/heraklion.md](docs/heraklion.md)**.
- Updated to upstream's newer city layout: a city's words live in its own `talk.js` (`src/cities/heraklion/talk.js` is a draft with a passenger for every voice, dealers, ranks and radio, so the game still drives and picks up passengers; its talk is not recorded yet), and the upstream changes to receipts, road signs to other cities, prices, admin charts and iPhone rendering are merged in.

**Staying current with upstream**
- `.github/workflows/sync-upstream.yml` checks `christosporios/tarifas@main` every six hours. If the merge is clean and `npm run build` passes, it pushes the merge to `main` and `heraklion` (Vercel then redeploys if runtime files changed). If there are merge conflicts or the build fails, it opens or updates an issue labelled `upstream-sync` with the file list and log; run the workflow by hand from the Actions tab any time.
- Deploying is kept rare: Vercel's ignored build step (`tools/ignore-build.mjs`, `ignoreCommand` in `vercel.json`) skips preview/non-production builds and production builds that only touch documentation (`docs/`, any `.md`), workflows (`.github/`) or `tools/ignore-build.mjs`. Quick work can be pushed to `heraklion` (or kept local); fast-forward `main` when a batch is ready to go live. `npm run hygiene` (also in CI) checks for private/generated files and obvious secrets; [AGENTS.md](AGENTS.md) is the checklist for future work.

**Fork plumbing and cleanup**
- Heraklion is now the first city: `/` is Heraklion, Athens moved to `/athens` (both maps are included and playable; Thessaloniki stays hidden until someone builds its map). The default city of `npm run city` and of the tools is Heraklion; tests that need the Athens data can run with `CITY_ID=athens`.
- The original author's links and business bits were removed from the game: the Twitter/Instagram handles and prompts, the `hello@tarifas.cab` address, the «Διαφημιστείτε» advertising page, and the upstream server scripts (`deploy/`, `.claude/`, `public/x.html`). Receipts, films and error messages no longer print `tarifas.cab`; they use the address of whatever copy you run, or nothing.
- The footer now links to the upstream repository and to this fork's source. The repository and homepage fields in `package.json`, the README and [CREDITS.md](CREDITS.md) state clearly that this is a fork.
- New fork identity: a new app icon and manifest icons, a Heraklion share image and Heraklion first-page pictures (replacing the original's mascot icons, `share.jpg` and Athens-only hero shots). The upstream README is kept verbatim at [docs/upstream/README.md](docs/upstream/README.md).

**What is deliberately simpler than Athens** (see [docs/heraklion.md](docs/heraklion.md#honest-limits-what-is-simpler-than-athens)): no hand-modelled landmarks, no marches/markets/police checks/bus lines, no finished passenger dialogue of its own (only a draft `talk.js`) and no recorded voices for Heraklion, no forbidden-turn data for the GPS. The paid-pass / advertising / admin-on-other-hosts features inherited from upstream are still in the code but off unless you configure them; the original's advertising sales page is gone.

**Later, upstream:** the long-term plan is to offer Heraklion to the original repository as a third city, once it is more complete. [docs/upstream-pr.md](docs/upstream-pr.md) lists what belongs in that pull request, what is fork-only polish that must stay here, and the gaps to close first (voices, landmarks, life of the streets, extra map layers).

## Rebuild the Heraklion map

Everything is scripted; about 8 minutes on a 16-thread machine. In PowerShell from the repo root:

```powershell
$env:CITY_ID = "heraklion"
$py = ".\.venv\Scripts\python.exe"      # numpy scipy pillow rasterio

node tools/heraklion-osm.mjs                      # OSM data via Overpass (~2 min, cached in data/raw/heraklion)
& $py tools/planet/heights.py data/raw/heraklion 35.339 25.133 -6000 -1750 48 48   # ground + floor guesses, prints FLOORS
node tools/build-map.mjs                          # the map: public/heraklion/map (~3 min)
node tools/small-map.mjs                          # coast.js + public/icons/heraklion.svg
& $py tools/fetch-hills.py                        # cover.png, hills.f32, hill pictures (ESA WorldCover + Terrarium)
node tools/hills.mjs
node tools/greens.mjs
node tools/poles.mjs
node tools/avenues.mjs
node tools/pieces.mjs                             # pieces the page streams
```

`data/raw/` and `public/heraklion/pieces/` are ignored by git; `public/heraklion/map/` and `src/cities/heraklion/` are tracked so that a fresh clone can play Heraklion without rebuilding. Details, coordinates and what each tool does are in [docs/heraklion.md](docs/heraklion.md).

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
- A Vercel-only setup is enough for a free public site in **solo mode**: set `NEXT_PUBLIC_SOLO=1` and `SITE_URL` (e.g. `https://tarifas-heraklion.vercel.app`) in the Vercel project (Settings → Environment Variables) before building. The game then starts driving at once with local traffic and passengers, with no city server and no database; other players, the radio, `/admin`, payments, conversation and shift logging stay off. Without `NEXT_PUBLIC_SOLO=1` the game expects the city server at `/city` (as above), and a plain Vercel deployment without it stops at the menu. Upstream's `deploy/` scripts for their droplet were removed from this fork.

Before making the repository public, check that no `.env*` file, `.data/`, `data/raw/`, `.venv/`, `node_modules/` or `.next/` is committed (`git status --ignored`), and read [CREDITS.md](CREDITS.md) about the upstream licence.

## Tests

Upstream's test suite covers the engine, the city server, the tools and both cities' data. Many upstream tests assume Athens is the loaded city (`CITY_ID=athens`), so `npm test` runs the suite through `tools/test.mjs`, which sets `CITY_ID=athens` for you:

```powershell
npm test
```

The full suite passes on Windows with Node 24 (1294 tests, 12 skipped) after the 26 Dec 2026 upstream merge. City-dependent expectations (the first city is Heraklion) and Windows path/line-ending issues in upstream tests were fixed for this fork; the few tests that read removed `deploy/` scripts were rewritten. `npm run hygiene` (also run by CI) refuses tracked private/generated files and obvious secrets; see [AGENTS.md](AGENTS.md) for the public-repo rules. CI (`.github/workflows/tests.yml`) runs `npm run build` on Ubuntu with Node 24.

## Credits and licence

See [CREDITS.md](CREDITS.md). In short: the game is © Christos Porios and the upstream contributors, with no licence declared upstream; the Heraklion additions are by this fork's author; the map data is © OpenStreetMap contributors (ODbL), elevation © Copernicus/DLR/Airbus and Mapzen, land cover © ESA WorldCover (CC BY 4.0). Upstream README: [docs/upstream/README.md](docs/upstream/README.md).
