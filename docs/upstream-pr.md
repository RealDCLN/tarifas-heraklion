# Sending Heraklion upstream (not yet)

The plan is to offer Heraklion to the original repository as an official third city, the same way Thessaloniki was added. Not yet — first make the city more complete. This note says what goes in such a pull request, what must stay here in the fork, and what to do first.

## Which changes belong to the city, and which only to this fork

This working tree mixes two things. Before opening a PR, split them by making a clean branch from the upstream base and taking only the first list.

**Belongs in the upstream PR (the city itself)**

- `src/cities/heraklion/` — the whole folder: `city.js`, `roads.js`, `ground.js`, `look.js`, `life.js`, `march.js`, `metro.js`, `talk.js` (when complete; the draft here is fork glue), `enter*.js`, `game.js`, `map.js`, `worker.js`, `coast.js`, `avenues-map.js`, `greens-map.js`, `hills/`.
- `tools/avenues.mjs`'s Heraklion handling (the tool is generalized to write `src/cities/<id>/avenues-map.js`; the Athens districts stay for Athens only).
- `tools/cities/heraklion.mjs` (the city's map-building rules) and the Heraklion OSM fetcher: rename `tools/heraklion-osm.mjs` to whatever fits upstream (or make `tools/fetch-osm.mjs` city-aware and drop the separate script). It writes to `data/raw/heraklion/`.
- `public/heraklion/` — the generated map (`public/heraklion/map/`, 1879 chunk files, ~110 MB) and the generated icon `public/icons/heraklion.svg`; `public/heraklion/pieces/` stays ignored and is built by `tools/pieces.mjs all`.
- `tools/coast.mjs` and `tools/build-map.mjs` — `seaSide: 'north'` (sea north of the coast, as Heraklion has it). This is general and keeps Athens/Thessaloniki unchanged.
- `tools/small-map.mjs` — the `heraklion` entry next to `athens` and `thessaloniki`.
- `tools/fetch-hills.py` — the `heraklion` entry in `P`; `tools/planet/heights.py` — UTF-8 read of the tile JSONs on Windows and the `share` fallback when no dense quarter has been seen. These are bugs/Windows fixes worth having upstream regardless.
- `src/cities/signs.js` — the `heraklion` SIGN entry and the two `ROADS` entries (Athens↔Heraklion 330 km by sea, Thessaloniki↔Heraklion 830 km via Athens). On upstream keep **`FIRST = 'athens'`** and `heraklion.path = '/heraklion'`; do not reorder the other cities, or the city server ports change.
- `src/cities/all.js` and `src/cities/load.js` — the two lines that add `heraklion` to `CITIES`, `GAME` and `MAP`.
- `app/(game)/heraklion/page.tsx` — the page under `/heraklion`. Upstream's pattern is the Thessaloniki page: hidden in production until opened (metadata with `robots noindex`, `cities().includes('heraklion')` check), or visible in dev. In this fork it redirects to `/` because Heraklion is first; in the upstream PR it must be the real page, with `Game city="heraklion"`, and `app/(game)/page.tsx` stays Athens.
- `next.config.ts` — add `heraklion/map` and `heraklion/pieces` to `TOWNS`.
- `docs/heraklion.md` — trimmed for upstream (coordinates, tools, how to rebuild, honest limits), without fork-identity text.
- Optional, if the upstream PR is meant to run the city server too: `deploy/compose.yaml` (a `city-heraklion-*` pair with `CITY_ID=heraklion`, `CITY_PORT=5181`? — whatever port the order in `SIGNS` gives; see `doorOf`), `deploy/caddy/Caddyfile` (static paths `heraklion/map/*` and `heraklion/pieces/*`), `deploy/up.sh` (`TOWNS`). Do not bring back the fork's deleted copies unchanged: take upstream's current files and add only the Heraklion entries.
- `src/cities/heraklion/*.test.js` — add at least a map test like `src/cities/thessaloniki/map.test.js` (grader/quality checks on `graph.json`, `height.bin`, etc.), keep `look.test.js` for the bus front labels and `destinations.test.js` for the known places, and make sure `npm test` and the CI pass with the new city.

**Stays only in this fork (do not put in the upstream PR)**

- `FIRST = 'heraklion'`, Heraklion at `/`, Athens moved to `/athens`, `app/(game)/athens/page.tsx`, root `app/(game)/page.tsx` rewritten for Heraklion and deleted `app/(game)/heraklion/page.tsx` redirect.
- `src/here/node.js` default city `heraklion` and `package.json` scripts (`fetch`, `map`, `predev`…).
- `lib/cities.ts` (every city with a map is open) and `lib/city.ts` `built()` (reads `CITIES[id].files`, needed only when Athens is not first).
- `src/links.js`, `lib/site.ts`, `lib/mail.ts` FROM/MAIL, `src/ui/menu.js`, `src/ui/hud.js`, `src/ui/door.js`, `src/ui/shut.js`, `src/main.js`, `src/game/updates.js` changes that removed the Instagram-follow module and original contacts, `src/clip/paint.js`, `src/clip/apps.js`, `lib/paper.tsx`.
- Fork brand artwork and pictures: `tools/brand.mjs` and `tools/icon.svg` (Heraklion cab and ΤΑΡΙΦΑΣ / ΗΡΑΚΛΕΙΟ logo), which draw `app/icon.png`, `app/apple-icon.png`, `app/favicon.ico`, `public/icons/icon-*.png` and the Athens share card `public/icons/share-athens.jpg`; plus the Heraklion share card `public/icons/share.jpg`, hero images `app/(game)/heraklion-*.avif` and `/odigos` pictures `app/(text)/odigos/*.avif` from the local `data/raw/heraklion/make-images.cjs`, and `app/(game)/athens/page.tsx`.
- Deleted `app/(text)/diafimistite`, `public/x.html`, `.claude/`, `deploy/`, `src/game/follow.js` + test, rewritten `.github/workflows/tests.yml` and README/CREDITS/`.env.example`.
- The rewritten Greek texts for `/odigos` and `/tarifes` (they assume Heraklion is the city of this copy; upstream's Athens pages stay theirs).

Git hint: `git diff` of this fork's `heraklion` branch against the upstream base contains both lists. Copy the first list onto a fresh branch from upstream's current `main` (the cities work, including Thessaloniki, has landed there), then squash into one commit and run the full CI.

## Make it more complete first

What is missing compared with how Athens and Thessaloniki are made, roughly in order of how much it would show in a review or in the game:

1. **Rebase on upstream's latest city work, and finish `talk.js`.** Upstream now keeps each city's words in `src/cities/<id>/talk.js`; this fork has a draft `src/cities/heraklion/talk.js` (one passenger per voice, four dealers, shared lines, and a radio list of 12 verified Heraklion/Cretan stations over HTTPS MP3 plus the shared ΚΑΣΕΤΑ cassette) so Heraklion runs; the 55 curated destinations are already in `doors.js`, but the talk still needs Heraklion's own people, words about those places, openers, talks, local knowledge/dialect (Cretan Greek: «εντάξει», «όπα», «με λένε / με λέει» etc. — check the upstream `src/cities/talk.test.js` rules) and, if the PR wants recorded voices, its `said.json` and recordings under `public/spoken` / `public/voices`. Without it passengers share Athens' generic openers and have no Heraklion talk of their own. The latest upstream merge landed on 26 Dec 2026; rebase on whatever is current then.
2. **Landmarks modelled by hand** (the upstream way): famous buildings get recipes in `tools/cities/heraklion-landmarks.mjs` (Knossos palace, the Venetian harbour with its arsenals and the Koules fortress, the Venetian walls with their bastions, Morosini fountain, the Archaeological Museum, Agios Titos, the Cathedral, the Municipal Market, the Stadium of Freedom, the airport, …) and `landmarks:` in `tools/cities/heraklion.mjs`; `tools/more.mjs` / `tools/known.mjs` equivalents if the upstream convention wants them. Today those places exist only as OSM footprints turned into ordinary generated houses or plain walls.
3. **A town quarter or two** in `src/cities/heraklion/quarters.js` (old town inside the walls, the harbour front, Knossos road) if the upstream `quarters` format is wanted, with walls, shops, awnings, colours.
4. **Life of the streets** in `life.js`: cafés with tables, koulouri/chestnut/lottery hawkers, pigeon flocks in Eleftherias Square, dogs, Christmas streets and trees, fireworks at New Year (the spots), marches (Crete has plenty of causes and banners; `march.js` with banners/placards/bigs/flags), market, closed streets (`closed.js`) and police checks (`SPOTS` in `roads.js`), city bus lines for `src/game/lines.js` and route geometry / per-line stop assignments in `roads.js` (today `lines: []`, while `heavy.buses` in `look.js` already lists the 18 real Αστικό ΚΤΕΛ Ηρακλείου urban lines as front labels).
5. **The extra map layers** Athens has and Heraklion skipped, if worth it: `fetch-bans.py` + `tools/bans.mjs` (forbidden turns for the GPS), `fetch-yards.py` + `tools/yards.mjs` (fences and schoolyards), `fetch-beyond.py` + `tools/beyond.mjs` (houses up to 1 km beyond the edge; needs `tools/hills.mjs` shape which exists), `tools/dividers.mjs` (avenues with a rail in the middle, if any street has one in the data), `tools/halfup.mjs`, `tools/aside.mjs`, `tools/levels.mjs` (bridges/underpasses; today `build-map` derives 101 crossings itself).
6. **Tests and CI**: the fork's suite is green through `npm test` (which sets `CITY_ID=athens` for upstream's Athens-default tests); upstream runs with Athens as default anyway. Add Heraklion to any list of cities in tests (in this fork `src/world/version.test.js` already covers it), tests for the north-facing sea in `tools/coast.mjs`, and a `map.test.js` for Heraklion.
7. **Small data polish**: sign places and avenues (`signs.places/avenues` in `tools/cities/heraklion.mjs` are empty, so no overhead boards and no bus-lane lettering beyond what was derived); `spelt` (OSM name fixes) if any street names are wrong; a couple of `berths`/`boats.rich` entries for the Venetian harbour boats; `trees.grove` mix (palms/cypresses vs bitter oranges) could be tuned.

None of this is needed for the game to be playable in this fork; they are what an upstream reviewer would compare against Athens and Thessaloniki. Do them in small pieces on the clean upstream branch, each with a map rebuild when `tools/cities/heraklion.mjs` changes (about 3 minutes for `build-map.mjs`, seconds for the tools after it; see [heraklion.md](heraklion.md)).
