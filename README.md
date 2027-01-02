# Ταρίφας Ηράκλειο — Tarifas Heraklion

A browser taxi game on the **real map of Heraklion, Crete**. You drive a silver cab, passengers wave you down and tell you where they want to go, and you find the way from street signs and memory — there is no GPS.

**Play online for free:** [tarifas-heraklion.vercel.app](https://tarifas-heraklion.vercel.app) — no account, no install.

Heraklion is at `/` · Athens is at [/athens](https://tarifas-heraklion.vercel.app/athens) · Thessaloniki is at [/thessaloniki](https://tarifas-heraklion.vercel.app/thessaloniki).

![Το Ταρίφας Ηράκλειο](docs/heraklion.jpg)

> **A fork of `christosporios/tarifas`.** The original **Ταρίφας** is a taxi game set in Athens by Christos Porios; the engine, writing, voices and tools are upstream's work. This fork adds Heraklion and makes it the front page. It is not affiliated with or endorsed by the original author.
>
> **Upstream status (2027-01-02):** the upstream repository, `https://github.com/christosporios/tarifas`, went non-public on 2027-01-02 (404 on the web and API), between about 15:32 UTC and 20:00 UTC, after its last public commit `f8efe14` (PR #1392) at 15:32:23 UTC. Whether it was made private or deleted is not publicly known. The original **Ταρίφας** game is still online and actively developed; since 2027-01-01 a US company, Tarifas Entertainment, Inc., runs it. This fork is frozen against upstream: the last upstream state merged here is commit `be8596c` (2026-12-28), later upstream commits were never merged, and this fork no longer syncs upstream automatically. This README only covers what this fork adds or changes; Athens and Thessaloniki are playable here because they come from upstream.
>
> **Not `Jimimimi/tarifas`:** GitHub's "forked from Jimimimi/tarifas" label is an artefact of GitHub re-rooting the fork network when the original repository disappeared. It is not the real origin: this fork was created from `christosporios/tarifas`, it has no connection to `Jimimimi/tarifas`, and leaving the fork network to stand alone is being handled.
>
> **Licence:** DCLN's original fork contributions are under the MIT Licence in [LICENSE](LICENSE). Upstream never had a licence file, so its original work remains © its author, all rights reserved, and this fork grants no licence to it; third-party data and assets keep their own terms. Read [LICENSE](LICENSE) and [CREDITS.md](CREDITS.md) before reusing or publishing anything.

## Heraklion city and map

- **Real map** built from OpenStreetMap and free satellite data: 12 × 12 km around the centre, 2,090 chunks and 35,051 buildings.
- **Map contents**: 1,860 addresses, 74 landmarks, 55 churches and 19 spawn points.
- **Outer-house fill**: Microsoft/Overture footprints plus a relaxed fill for sparse outer areas (10,700 houses), without bloating dense ones.
- **Destinations**:
  - A 133-place runtime pool: 80 curated famous places (78 effective after two runtime swaps), 55 `PLACES` and 46 `EXTRA` verified places.
  - Smarter destination selection in sparse outer areas.
- **True-to-life details**:
  - 10 curated paved squares, stadiums and tracks, Venetian Walls and Knossos ruins, Koules.
  - Public campus, cemetery, airport and parking styles; north sea with coast, hills and Psiloritis.
  - Improved Heraklion terrain: ground is rebuilt from the Copernicus surface model with roof/vegetation noise removed (robust median + light smoothing; stronger ground-only smoothing where ESA WorldCover says built up), keeping the real slopes, valleys and big hills; `build-map.mjs` uses that ground as it is for Heraklion, then only nearby streets are eased (`calm`, cap 8 m), the port/Koules coastal avenue (Sofokli Venizelou / Nearchou / 18 Anglon) is smoothed along its own profile (`coastCalm`) so it no longer goes up and down, and over-steep streets fixed by `gentle`. Athens and Thessaloniki are unchanged.
- **5 neighbourhood quarters**: harbour front, old town, Nea Alikarnassos, Ammoudara/Gazi coast and Knossos village.
- **Direction boards**: 17 real places, 172 boards and 2 overhead gantries.
- **Street names**: 4 OpenStreetMap fixes, now 2,202 names.
- **Venetian harbour**: yachts and small boats moored in the old harbour.

## Heraklion gameplay

- **Bus fronts**: the 18 real urban lines of Αστικό ΚΤΕΛ Ηρακλείου; in-game bus routing stays generic.
- **Radio**: 12 Cretan stations over HTTPS plus the ΚΑΣΕΤΑ cassette.
- **Street life**: 22 cafés, 18 hawkers, 13 pigeon flocks, 6 dogs and harbour visitors.
- **Christmas**: 8 trees, 4 nutcrackers, 9 lit streets, 10 lamp streets, 14 strolls, 10 squares and 11 plazas.
- **Weekly rhythm**: 6 real weekly markets, 11 night check spots, 9 church bells, daily air and localised signs.
- **Real shops**:
  - 953 real shop boards (958 in the current build) from 1,137 curated entries: 953 OpenStreetMap businesses and 184 web-verified local shops.
  - 10 shop kinds, including pedestrian shopping streets.
- **Draft talk pack**:
  - 20 passengers and 34 talks (14 landmark, 5 tourist), 70 Cretan `dialect` forms of shared small-talk, arrival, paying, goodbye, reaction and receipt lines, 12 Greek and 5 English openers. Heraklion's own openers and talks are preferred in solo (`nextTalk`), so Cretan words appear early and often.
  - 133 places, remarks and snack lines; still `draft: true` with no recorded voice pack, and driving works without it.
- **Passenger speech**:
  - 641 generated Greek place-name clips (recorded greeting + place name) and 185 generated shared line clips (158 Greek + 27 English) for the Cretan lines, Heraklion talks, tourist lines, openers and souvlaki lines (`public/voices/heraklion/lines.json`), ~7.6 MiB in total (gTTS, 2026-12-26).
  - **Free multi-voice pilot** (generated TTS, not recorded by humans; no paid API, key or account): a scoped subset of 71 Greek line clips for `anna` (Pocket TTS Greek, voice Eleni) and 65 for `chrysa` (Pocket TTS Greek, voice Katerina), plus all 27 English line clips for `sloane` (Piper `en_GB-alba-medium`), stored under `lines.json` → `voices` (~2.5 MiB, 163 clips). Each covered voice plays its own clip where it has one; voices and lines without one (`stavros`, `miltiadis`, the rest of anna's and chrysa's lines, and all place names in `names.json`) keep the shared gTTS clips. Pocket TTS Greek runs locally on CPU (myned-ai/pocket-tts-greek, CC BY 4.0, a fine-tune of Kyutai Pocket TTS); Piper is local too; `tools/heraklion-voice-lines.py` regenerates the clips from cached models.
  - A genuine Greek browser voice is only a strict fallback for an uncovered place phrase; Greek is never sent to an English voice. The talk pack is still `draft: true` and has no human-recorded Heraklion voice pack; place names remain one shared gTTS voice, and the generated voices are standard Greek, not Cretan-accented.
- **«ΕΙΣΤΕ ΕΔΩ» location card** on the map, with Greek street/area and nearest-landmark detail, a live red cab marker with heading (instead of upstream's rough circle/GPS note), an off-screen pointer and sea/outside fallbacks.
- **Heraklion petrol stations and taxi ranks**: real OpenStreetMap stations and ranks placed on the Heraklion map (`fuel-map.js`, `stands-map.js`) for upstream's petrol and rank gameplay; Heraklion uses empty trade squares instead of Overture trade data, keeping its own curated shops.
- **Μούτζα**: a visible **Μούτζα** button beside the menu (also key **5**, the touch palm button and controller R3) throws the open-palm gesture out of the cab window, with the stiff-fingered double thrust; a real crash also earns the driver a μούτζα automatically, with a short rest before another. It is the Greek open-palm insult (Byzantine soot-smearing), not a wave or “five”.
- **Αεροταξί**: a light taxi helicopter entered and left from the street with the remappable key **I** (default `KeyI`, action `heli`), the visible **Αεροταξί** button or the in-street menu switch; Esc exits back to the cab. Works in solo and friends multiplayer, in Heraklion (also Athens and Thessaloniki where the maps exist). Free third-person flight over the whole map: a procedural yellow/ink taxi helicopter with spinning rotors and a chase camera, W/S forward/back, A/D turn, Q/E strafe, Space up, Shift down, mouse drag/click to look or turn, and on-screen up/down/exit buttons for touch. In the air-taxi loop you fly to the yellow pickup beacon, then the blue drop-off beacon at a real place from the city's spawn/landmark list (`ROADS.spawns`); a toast and a game-money fare (about 8–60 game euros, from flight distance) go to your saved taxi cash (`tarifas` in `localStorage`), the HUD shows altitude, speed, target name and distance, fare and completed/earned totals, and the next passenger is offered automatically. Limits: the helicopter is a procedural stylized model (no hand-modelled or real asset), there is no building collision (ground/water altitude clamp and map bounds only), and jobs are aerial pickup/drop-off objectives at real places with game-money fares — not spoken passenger conversations or new voice content; street passengers and other traffic simulation still centre on the cab. Fares are game money only, do not affect street-ride rank or stars, and there are no real payments, accounts or extra keys.
- **Δύσκολη λειτουργία (hard mode)**: an optional switch in «Ρυθμίσεις» on the start menu and in the in-street menu, off by default and remembered per browser (`tarifas-hard`). While on, you only get the destination's name: the passenger's note has no arrow button, T/the paid arrow and the first-ride arrow do nothing, the arrow HUD stays hidden, the paper map shows no destination circle, label or ride marker, the GPS does not lead to the passenger's place, and the Αεροταξί HUD hides the distance and its 3D pickup/drop-off beacons. Passengers still say the name, fares, tips, rank, stars and all other controls work as before.
- **Remappable keybinds**: every keyboard action can be changed in «Ρυθμίσεις → Πλήκτρα» (driving, steering, handbrake, manual gears, glances, talk, horn, indicator, address, answers, kick, μούτζα, αεροταξί, flashes, window, map, GPS, radio, cigarette, freddo, voices, receipt, notifications, fullscreen and wireless). Changes save per browser in `localStorage`, show on the key help and HUD hints, refuse keys already in use or reserved for Esc/Enter/help/volume, offer one-click reset, and leave controller and touch controls on their defaults.

## Site, brand and fork polish

- **Heraklion first**: `/` is always Heraklion, `/athens` is Athens, `/thessaloniki` is Thessaloniki; old `/heraklion` links redirect to `/`. Editing `/thessaloniki` or `/athens` back to the base URL opens Heraklion even if the `tarifas_city` cookie still names the other city (no cookie clearing needed).
- **Brand**: Tarifas Heraklion name, icons, share cards and metadata; per-city receipts; the fine pass is named `Ταρίφας Ηράκλειο Excellence`; the site footer, in-game menu, `/nea` and page metadata credit **DCLN**.
- **Solo Vercel edition**: `NEXT_PUBLIC_SOLO=1` and `SITE_URL` are the only environment variables — no database, keys, admin or payments; `/admin` explains it is closed, and server-only save sync, device-move and career pages are hidden/disabled.
- **Greek pages and cleanup**: `/odigos`, `/tarifes` and `/nea` rewritten for Heraklion; `/aporrito` and `/oroi` are upstream's legal pages adapted for this fork (Heraklion branding, solo section, no Instagram); upstream's social, advertising, contact and deploy bits removed; ban contact points to GitHub issues.
- **Performance, SEO and PWA**:
  - Cache headers, Greek 404, 308 redirects, metadata and JSON-LD, manifest and static `/aporrito`.
  - Solo talking UI fixes, and a redesigned static `/nea` changelog with 26 items.
- **Checks and sync**: `npm run hygiene` guards public-repo hygiene and CI runs tests and build. The upstream sync workflow (`sync-upstream.yml`) is dormant and is being switched to manual dispatch only: upstream became non-public on 2027-01-02, so there is nothing to fetch and this fork no longer syncs automatically. When it ran, `tools/fork/sync.mjs` built the next tree from the latest `upstream/main` with `git merge-tree` and applied the fork overlay (`tools/fork/overlay.json`, `tools/fork/resolve/*.mjs`); only a clean, resolved result that passes hygiene, tests and build is pushed as one merge commit to `main`. Conflicts or failures push nothing and update the open `upstream-sync` issue in place. This fork is an independent Heraklion edition — its draft upstream PR #417 was closed unmerged — see [docs/upstream-sync.md](docs/upstream-sync.md).
- **From upstream, untouched by this fork**: Thessaloniki, real cars, passes, multi-city admin and spoken turns all come from upstream merges up to commit `be8596c` (2026-12-28). The upstream repository, `https://github.com/christosporios/tarifas`, is no longer public (404 since 2027-01-02); the fork continues on its own with no upstream syncing until further notice.

## Docs and development

- [docs/heraklion.md](docs/heraklion.md) — full map rebuild, coordinates, details and honest limits.
- [docs/fresh-clone.md](docs/fresh-clone.md) — what to know on a new machine or clean clone: setup, ignored files, Windows/WSL notes, checks, deployment, upstream sync (dormant since upstream went non-public on 2027-01-02) and closed decisions.
- [docs/upstream-sync.md](docs/upstream-sync.md) — how the fork kept up with upstream through the overlay sync (manifest, resolvers, workflow; now dormant after upstream went non-public on 2027-01-02; the draft upstream PR #417 was closed unmerged).
- [docs/free-multiplayer.md](docs/free-multiplayer.md) — play with friends from your PC for free: `npm run friends` prints one temporary link they open in a browser (no account or install for them), with an automatic free localhost.run fallback when Cloudflare's Quick Tunnel is slow or unavailable.
- [CREDITS.md](CREDITS.md) — attribution, licences and data credits.
- [AGENTS.md](AGENTS.md) — working rules, public-repo safety and checks.
- [docs/upstream/README.md](docs/upstream/README.md) — the upstream README, kept verbatim (last refreshed 26 Dec 2026; upstream is no longer public).

Requirements: Git and Node 24. A fresh clone needs no env file. To run locally:

```bash
git clone https://github.com/RealDCLN/tarifas-heraklion.git
cd tarifas-heraklion
npm ci
npm run dev
```

Open <http://localhost:5180>. Add `?alone` for single player without a city server, or set `NEXT_PUBLIC_SOLO=1` and `SITE_URL` for a Vercel solo site. Upstream (`https://github.com/christosporios/tarifas`) went non-public on 2027-01-02, so adding the upstream remote and fetching from it will fail; local overlay-sync dry-runs only work against an archive or mirror of the upstream repo at commit `be8596c` (2026-12-28) or older (see [docs/fresh-clone.md](docs/fresh-clone.md)).

The generated map, voice clips and overlays are tracked in git, so a fresh clone can play without rebuilding; `.data/`, `data/raw/` and `public/*/pieces/` are ignored and generated on demand. See [docs/fresh-clone.md](docs/fresh-clone.md) for setup details, Windows build/server notes and verification steps.

Run the checks with `npm test` and `npm run hygiene`. `main` is the only branch. The fork's additions are © this fork's author; see [CREDITS.md](CREDITS.md).
