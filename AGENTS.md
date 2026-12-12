# AGENTS.md — notes for an AI agent picking up this repo

## What this repo is

A portable, standalone copy of a PATH departures board. It shows live
next-train times for a Port Authority Trans-Hudson (PATH) station, defaulting
to Grove Street (Jersey City). Plain HTML/CSS/JS plus a tiny Node server.
No framework, no build step, no npm dependencies.

## Clone and run

```bash
git clone https://github.com/ashandscarlet/muse-charm-path-app.git
cd muse-charm-path-app
node server.js
```

- Requires **Node 18+** (`node --version` to check). No `npm install` — there
  are no dependencies.
- The server listens on port **3000** by default. Override with
  `PORT=8080 node server.js`.
- Open **http://localhost:3000** in a browser. That is the whole install.

## How the feed is fetched

- Live data comes from the Port Authority real-time feed:
  `https://www.panynj.gov/bin/portauthority/ridepath.json`
- That feed sends **no CORS headers**, so a browser page cannot fetch it
  directly. `server.js` fetches it server-side and serves it back to the
  page at `GET /api/departures?station=GRV`. The server exists for this
  proxying; do not remove it and do not point the page at the feed URL
  directly.
- The server caches the feed for 15 seconds in memory. The page refreshes
  every 30 seconds while open.

## File map

| File | What it does |
| --- | --- |
| `server.js` | Dependency-free Node server (built-in `http` + global `fetch`). Serves static files and `GET /api/departures?station=<CODE>`, which returns `{ station, updatedAt, destinations }` from the live feed. |
| `index.html` | Board markup: header (station name, clock), station picker button, "Use my location" button, hero next-train section, `To New York` / `To New Jersey` groups, Refresh button, footer, station picker sheet. |
| `app.js` | All client logic: fetching `/api/departures`, hero + group rendering, countdown ticking, stale-train rule, in-page station picker (localStorage), open-time auto-locate (board v10) and the "Use my location" button (live read, waits for the fresh fix before fetching). |
| `styles.css` | Dark theme, near-black background, large type. Responsive: centred narrow column on wide screens. |
| `README.md` | Human-facing docs: how to run, how the feed works, board rules. |
| `screenshots/` | Board screenshots (desktop, Charm 480×480, picker) + `shoot.py`, the Playwright script that retakes them against a running server. |
| `assets/` | Images used by the README: a photo of Scarlet typing and Muse / Charm product photos. |
| `.gitignore` | `node_modules`, `.DS_Store`. |

## Board rules — do not change these

These behaviours are deliberate and were fixed after real-world testing
against the live feed. Do not "improve" them without being asked.

1. **Feed-only.** Show exactly what the feed lists. Never invent, estimate,
   or derive a train from neighbouring stations, even if a direction looks
   empty.
2. **Stale-train drop (60 seconds).** Drop any train more than 60 seconds
   past its arrival time, where arrival = fetch time + `secondsToArrival`.
   The feed sometimes keeps reporting a departed train as `"0 min"`; that
   train must disappear, not linger.
3. **"Due" only within ±60s.** `Due` shows only within 60 seconds either
   side of arrival. Trains with no ETA (e.g. `"Delayed"`) still show, using
   the feed's own wording.
4. **Empty direction stays visible.** If a direction has no trains, keep its
   heading and show an honest "No trains listed right now" note. Never hide
   the heading.
5. **Hero = soonest upcoming train overall**, big countdown on the left,
   big direction on the right (`Heading to NYC` for `ToNY`,
   `Heading to NJ` for `ToNJ`).
6. **Station picker is in-page.** A large button opens a list of all 13
   stations as tappable rows. Do not replace it with a native `<select>` —
   the host dropdown does not work reliably on small touch devices.
7. **Open-time auto-locate (board v10).** Every open starts on a
   full-screen "Locating…" screen and takes a fresh live location read
   (`maximumAge: 0`) *before* any departures are fetched — the board must
   never show the remembered station's trains while a locate is still
   pending. A fresh locate wins over a stored manual pick. If the locate
   fails (denied, unavailable, timeout), fall back to the remembered
   station (a stored manual pick, otherwise Grove Street), show an honest
   banner saying so ("Couldn't get your location — showing … instead"),
   and only then fetch departures. The 30-second refresh timer starts
   only after the open-time locate resolves. A manual pick still wins
   within a session (picker) and is the fallback when the locate fails —
   it is remembered only until the next open, when the fresh locate runs
   first.
8. **"Use my location" waits for a fresh fix (board v9).** The button does
   a live geolocation read (`maximumAge: 0`, never a cached position) and
   only fetches departures after the fresh position arrives — it must
   never fetch from the stored station while a locate is pending. A fresh
   locate wins over a stored manual pick. If the locate fails, the board
   says so on screen (status line + fallback banner:
   "Couldn't get your location — still showing …") and keeps the old
   station; it fetches nothing and changes nothing. The open-time locate
   (rule 7) is a live read too, and shares the same failure handling.
9. **The fallback banner is honest, never silent.** Whenever the board
   falls back to the remembered station because the location could not be
   read, the banner must say so. Never quietly show old-station trains
   as if they were the nearest station's.

## How to verify it works

```bash
node server.js &
curl -s "http://localhost:3000/api/departures?station=GRV"
curl -s -o /dev/null -w "%{http_code}\n" http://localhost:3000/
kill %1
```

- The first `curl` must return JSON with `station: "GRV"` and live
  destinations (each with `messages` carrying `headSign`,
  `arrivalTimeMessage`, `secondsToArrival`). If it returns an error, the
  feed is unreachable — check network access to `panynj.gov` before
  changing code.
- The second `curl` must return `200` and the page HTML.
- Open http://localhost:3000 in a browser and confirm: the board briefly
  shows the "Locating…" screen, then lands on the nearest station with
  the hero showing the next train with a countdown, both direction groups
  render, the station picker opens and switches station, and Refresh
  updates the "updated" time in the footer. With location permission
  denied, confirm instead that the board falls back to the remembered
  station and shows the "Couldn't get your location" banner.
- `screenshots/shoot.py` grants the browser geolocation at Grove Street
  so the retaken screenshots exercise the v10 success path (locate, then
  land on Grove Street). It does not exercise the fallback path.
