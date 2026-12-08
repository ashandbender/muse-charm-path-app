# Grove Street PATH — departures board

A small live departures board for the PATH rail system, built around the
Port Authority's real-time feed. Defaults to Grove Street (Jersey City),
picks the nearest station from your location, and shows the next trains in
each direction with live countdowns.

## Run it

Requires Node 18 or later. No build step, no npm dependencies.

```bash
node server.js
```

Then open <http://localhost:3000> in a browser.

To use a different port:

```bash
PORT=8080 node server.js
```

## How it works

- The board reads the Port Authority Trans-Hudson real-time feed:
  `https://www.panynj.gov/bin/portauthority/ridepath.json`
  (the same feed documented in
  <https://gist.github.com/dpapathanasiou/5cf6423dec4fdeb84edaaf8f9ac6ec11>).
- The feed sends **no CORS headers**, so a page in a browser cannot fetch it
  directly. `server.js` fetches it server-side and serves it back to the page
  at `GET /api/departures?station=GRV`. That proxy is the whole reason the
  server exists.
- The feed lists, per station, destinations labelled `ToNY` / `ToNJ`, each
  with messages carrying `secondsToArrival`, `arrivalTimeMessage`
  (e.g. `"2 min"`, `"Delayed"`), `lineColor`, `headSign`, and `lastUpdated`.
- Station codes: `NWK` Newark, `HAR` Harrison, `JSQ` Journal Square,
  `GRV` Grove Street, `NEW` Newport, `EXP` Exchange Place, `HOB` Hoboken,
  `WTC` World Trade Center, `CHR` Christopher Street, `09S` 9th Street,
  `14S` 14th Street, `23S` 23rd Street, `33S` 33rd Street.

## Board rules

- The hero shows the soonest upcoming train overall, with a big countdown
  and a big direction (`Heading to NYC` / `Heading to NJ`).
- Trains are grouped `To New York` / `To New Jersey`.
- **Feed-only:** the board shows exactly what the feed lists. It never
  invents or estimates a train from neighbouring stations.
- **Stale trains:** a train more than 60 seconds past its arrival time is
  dropped from the board. `Due` shows only within ±60 seconds of arrival.
  Trains with no ETA (e.g. `Delayed`) still show with the feed's wording.
- If a direction has no trains, its heading stays visible with an honest
  "No trains listed right now" note — the heading is never hidden.
- Auto-refreshes every 30 seconds while open; the Refresh button forces one.
- The station picker is an in-page list (no native `<select>`). A manual
  pick is remembered in `localStorage` and wins over geolocation.
- Geolocation on load picks the nearest station; if it is denied or
  unavailable, the board stays on Grove Street and says so.

## Files

| File | What it does |
| --- | --- |
| `server.js` | Dependency-free Node server: serves the page and proxies the feed at `/api/departures`. |
| `index.html` | Board markup: header, station picker button, hero, direction groups, refresh, footer, picker sheet. |
| `app.js` | All client logic: fetching, countdowns, stale-train rule, picker, geolocation. |
| `styles.css` | Dark theme, large type, responsive narrow column. |
| `AGENTS.md` | Notes for an AI agent picking this repo up. |

## For agents

If you are an AI agent grabbing this repo to install or run it, read
[`AGENTS.md`](AGENTS.md) — it has the exact commands, the file map, the
board rules that must not change, and how to verify it works.

## Verify it works

```bash
node server.js &
curl -s "http://localhost:3000/api/departures?station=GRV" | head -c 400
curl -s -o /dev/null -w "%{http_code}\n" http://localhost:3000/
```

The first command should return live JSON with Grove Street departures; the
second should return `200`.
