# Play with friends for free

You host the game on your own PC. Everyone else just opens one link in a browser — no install, no account, no pass, and nothing is changed on the public Vercel solo site.

## Quick start

1. Have **Node 24** and the project's dependencies (`npm install`, once).
2. From the project folder run:

   ```bash
   npm run friends
   ```

3. Wait until it prints a link like `https://<random-words>.trycloudflare.com` under **Share this link with your friends**, then send that link to them. On this PC you can also use `http://localhost:8080`.
4. Friends open the link and play **Heraklion** (first city), **Athens** (`/athens`) or **Thessaloniki** (`/thessaloniki`) in the browser.
5. Keep the window open while you play. **Ctrl+C** stops the city servers, Next.js, the proxy and the tunnel, and frees the ports.

The first `npm run friends` builds a multiplayer copy of the site into `.next` (a few minutes). Later launches reuse it while the source is unchanged (marked in the ignored file `.next/.friends-build`); `--rebuild` forces a fresh build. A build made with `NEXT_PUBLIC_SOLO=1` (the public Vercel site) is never reused. Each launch also checks GitHub first and fast-forwards a clean, out-of-date copy to the latest `origin/main`, so the build cache refreshes by itself (see [Automatic updates](#automatic-updates)).

## What it starts

| Piece | Where | Notes |
|---|---|---|
| Local proxy | `http://localhost:8080` (`FRIENDS_PORT` or `--port`) | Sends `/city` to Heraklion, `/city/athens…` to Athens, `/city/thessaloniki…` to Thessaloniki and everything else to Next.js. Also forwards WebSocket upgrades. |
| City servers | `:5181` Heraklion, `:5191` Athens, `:5201` Thessaloniki | `CITY_ID=<city> npm run city` equivalent; each city is separate. |
| Web (Next.js) | `:5180` (`npm start`) | Starts with `SITE_URL` set to the tunnel URL (or the local URL) and no `CITY_URL`, so server-side calls go to the local city servers. |
| Cloudflare Quick Tunnel | random `https://….trycloudflare.com` | `cloudflared tunnel --url http://127.0.0.1:8080 --no-autoupdate`. No Cloudflare account needed. |

If `cloudflared` is not on `PATH`, the launcher downloads the official Cloudflare release once into the ignored folder `data/tools/` (`cloudflared.exe` on Windows x64 and 64-bit Linux; on macOS install it with `brew install cloudflared` or use `--no-tunnel`). No admin rights are needed.

## Options

```bash
npm run friends                   # tunnel + share link
npm run friends -- --no-tunnel    # local / same Wi-Fi only (alias: --local)
npm run friends -- --port 8081    # another proxy port (or FRIENDS_PORT=8081)
npm run friends -- --rebuild      # fresh multiplayer build
npm run friends -- --no-update    # skip the startup check for origin/main (or FRIENDS_NO_UPDATE=1)
npm run friends -- --help
```

Ports `5180`, `5181`, `5191`, `5201` and the proxy port must be free. If one is busy the launcher says which and exits without starting anything. Set `FRIENDS_DEBUG=1` to see tunnel and city-server logs.

### Automatic updates

At startup, before building or starting anything, `npm run friends` checks GitHub (`origin/main`) so the local friends copy stays on the latest version, just like the deployed site:

- **Clean and behind:** it fast-forwards with `git merge --ff-only origin/main` and prints `[update] Fast-forwarded to latest origin/main <new> (was <old>)`. The build cache notices the new commit and rebuilds the multiplayer version automatically on that launch, so friends get the latest site. When nothing changed it prints `[update] already latest (origin/main <sha>)` and starts as usual.
- **Local changes are never overwritten:** uncommitted or staged edits to tracked files, local commits ahead of `origin/main`, or a diverged history are left untouched; the launcher prints a warning that the local copy differs from `origin/main` and runs your local version instead. Commit or stash your edits and run `git pull` to get back on the latest `origin/main`.
- **Offline or fetch failure:** after a short timeout (~20 s) it prints `[update] could not check origin/main — using local copy` and continues with the local files. A copy without git or without an `origin` remote (for example a downloaded zip) skips the check quietly.
- **Opt out:** `--no-update` (or `FRIENDS_NO_UPDATE=1`) skips the check for offline use or while developing.

### Local / LAN mode (`--no-tunnel`)

No Cloudflare. It prints `http://localhost:8080` and any LAN addresses such as `http://192.168.1.20:8080` for people on the same Wi-Fi. The proxy and the city servers listen on all interfaces so phones/other PCs on the LAN can reach the page and the WebSockets (the page connects to ports `5181`, `5191`, `5201` directly); allow Node through your firewall if Windows asks. Only use this on a network you trust, since anyone on it can open the address while you run.

## `.env.keys`

The launcher keeps local keys in the ignored file `.env.keys`:

- On first run it is created with a generated 64-character hex `SESSION_SECRET`. If the file exists without a usable secret (missing or under 32 characters), one is generated/replaced. It is never printed and must never be committed; `npm run hygiene` checks the public repo.
- Values in `.env.keys` are passed to the city servers and Next.js (without overriding variables you set explicitly in your shell). Changes take effect the next time you run `npm run friends`.

Optional values you can add:

| Key | What it gives you |
|---|---|
| `DATABASE_URL` | A Postgres database (a free Neon, Supabase or similar tier works). Enables the car-radio station, `/admin` settings, radio adverts, statistics and persistence across restarts for all three cities. The launcher runs migrations (`tools/db.mjs`) before starting; build may take a little longer. Use the provider's pooled connection string if it offers one. |
| `ADMIN_PASSWORD` | Password (10+ characters) for `/admin`. Admin changes need a database. |
| AI keys (see `.env.example`) | Optional, paid services for talking passengers; not needed for free play. |

Not needed for a friends session: `SITE_URL`, `NEXT_PUBLIC_SOLO` and Stripe keys; the launcher overrides `SITE_URL` and never builds or runs in solo mode.

## Basic mode: no database

Without `DATABASE_URL` everything still runs:

- Each of the three city servers keeps its own state in memory with the default **20 free licences** (so up to 20 drivers at once per city; more people wait in the queue). Drivers, licences and the queue reset when you stop.
- No radio, no `/admin` changes, no shared persistence.
- Next.js still uses its own local PGlite database under `.data/` (ignored) for the game pages.
- Environment overrides are passed to the city servers; for a quick memory-only trial you can use e.g. `CITY_RADIO=1 npm run friends -- --no-tunnel` (radio on from the start) or `CITY_LICENCES=30` (1–80).

## Optional: free Postgres for radio, admin and persistence

1. Create a free Postgres project (for example Neon or Supabase) and copy its connection string.
2. Add one line to `.env.keys`, for example `DATABASE_URL=postgresql://user:password@host/db?sslmode=require` (use the exact string your provider gives you; never commit it).
3. Optionally add `ADMIN_PASSWORD=choose-something-long` (10+ characters).
4. Run `npm run friends` again. The launcher migrates the database, all three city servers and Next.js share it, and `/admin` opens the settings (including the radio) at the tunnel/local address.

The database is optional: if it is unreachable the launcher reports a clear error instead of starting half-broken.

## How the tunnel works, and its limits

- **Cloudflare Quick Tunnel** gives a temporary random `https://<random>.trycloudflare.com` address; it changes on every launch, supports HTTPS and WebSockets (`wss://`), and needs no Cloudflare account. Cloudflare terminates TLS and forwards traffic to the local proxy on your PC.
- **It is public while it runs.** Anyone who gets the link can open the game and use the free licences (like any visitor to a server). Share it only with your friends and press Ctrl+C when you are done. No keys or `.env.keys` values are ever sent to the browser or exposed publicly.
- **Your PC is the server.** If it sleeps, shuts down or loses internet, everyone is disconnected. Home upload bandwidth and your latency affect friends; traffic for each city (cars, positions, voice when radio is on) is modest for a handful of players but this is not sized for a public launch.
- **Quick Tunnels are best-effort.** Cloudflare may rate-limit or occasionally refuse them; if the tunnel does not come up the launcher exits with an error and suggests `--no-tunnel`. `cloudflared` is downloaded from GitHub releases on first use if it is not installed.
- **Defaults without a database:** 20 free licences per city, no radio or admin changes. With a database an admin can raise free licences up to 80 and turn the radio on; friends still only need the browser link.
- **The public site is separate.** `vercel.json`, the Vercel project and `NEXT_PUBLIC_SOLO=1` are untouched; this only runs at home.

## Troubleshooting

- **A port is already in use** — stop the other `npm run friends`, `npm run dev` or city server, or use `--port`.
- **Tunnel does not start** — check that this PC can reach the internet and GitHub (first download); run with `FRIENDS_DEBUG=1` to see cloudflared's log, or use `--no-tunnel`.
- **Friend's link does not open** — the link is new every launch; keep the launcher window open and the PC awake; make sure you sent the current `https://….trycloudflare.com` address.
- **No radio or `/admin`** — add `DATABASE_URL` (and `ADMIN_PASSWORD`) to `.env.keys` and restart.
- **Build fails or you changed branches** — fix the build error and run again; `--rebuild` forces it. `.next/.friends-build` records the commit and working-tree state the build was made from.
- **It runs an older version or your local edits** — read the `[update]` lines at the top: when the copy is behind it fast-forwards and rebuilds automatically, but it will not touch uncommitted changes, local commits or a diverged history. For a quick run without the GitHub check use `--no-update`.
