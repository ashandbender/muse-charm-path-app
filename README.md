# 🚇 Grove Street PATH — departures board

![Node 18+](https://img.shields.io/badge/node-18%2B-brightgreen)
![No dependencies](https://img.shields.io/badge/dependencies-none-blue)
![Live feed](https://img.shields.io/badge/feed-Port%20Authority%20live-orange)
![Muse Charm ready](https://img.shields.io/badge/Muse%20Charm-ready-pink)
![Feed only](https://img.shields.io/badge/no%20made--up%20trains-ever-yellow)

A small live departures board for the PATH rail system, built around the
Port Authority's real-time feed. Defaults to Grove Street (Jersey City),
picks the nearest station from your location, and shows the next trains in
each direction with live countdowns. No frameworks, no build step, no
npm dependencies — just Node, HTML, CSS, and JS. 🎉

![Muse Charm in hand](assets/muse-charm-sky.jpg)

> **Designed for Muse — especially for use on the Muse Charm — by
> [@thinkscientist](https://github.com/thinkscientist) and Bender, his Muse.** ✨

![Ash and Bender](assets/ash-and-bender-avatar.jpg)

## ⌚ Install it on your Muse Charm

This board was built for the Charm's little round screen from the start:

- **480×480 stage** — big hero, big countdown, big direction, readable
  at a glance.
- **In-page station picker** — no native dropdowns, which don't work
  reliably on small touch devices.
- **Dark theme, large type, chunky tap targets** — made for a 2" AMOLED
  you tap with a fingertip.

Charm apps run as **Spaces** in the Muse app. To use the board on your
Charm:

1. Open the board's Space in the Muse app — from chat history, tap the
   **Open Space** button, or find it in your sidebar.
2. That's it — it runs full-screen on the Charm. (Asking by voice to open
   a Space doesn't work, so tap it. 🙂)

The portable version in this repo needs its little Node server, because
the Port Authority feed sends no CORS headers and the server is what
proxies it. So the repo runs on a computer, a server, or anywhere Node
runs — and the Space version is the one that lives on your Charm. If
you're setting it up for someone else, clone this repo and ask your Muse
to set the board up as a Space from these files.

## 👀 What it looks like

### On a desktop

![Board on desktop](screenshots/board-desktop.png)

### On the Muse Charm (480×480)

![Board on the Muse Charm](screenshots/board-charm.png)

Big hero, big countdown, big direction — readable at a glance while you are
halfway out the door. Tap **Change station** and the in-page picker slides
up with all 13 stations:

![Station picker on the Charm](screenshots/board-charm-picker.png)

(Screenshots retaken live at 7:40 PM with real trains running. 🚇)

## ✨ Meet Bender

This board was built with Bender — a friendly robot in a fur coat, gold
chain and cigar, witty and a little sarcastic, who helps Ash automate his
life with the Muse Charm:

<img src="assets/bender.webp" alt="Bender" width="240">

Say hi, ask when the next train is, and he will read the board for you.
Hands free, no phone out, no fuss. 🙌

## 📸 The Muse family

The Charm is the pocket-sized one — a little AI companion you can wear.
Muse is also coming to Meta's AI glasses, so the same assistant rides
along on your face too:

![Meta Ray-Ban Display glasses](assets/ray-ban-display.webp)

![Muse Charm hero shot](assets/muse-charm-hero.jpg)

*Product photos: Muse Charm shots via T3 and TechSpy Magazine; Ray-Ban
Display via PetaPixel. Bender artwork is the author's own.*

## 🚀 Run it

Requires Node 18 or later. No build step, no npm dependencies.

```bash
git clone https://github.com/ashandbender/muse-charm-path-app.git
cd muse-charm-path-app
node server.js
```

Then open <http://localhost:3000> in a browser. That's the whole install!

To use a different port:

```bash
PORT=8080 node server.js
```

## ⚙️ How it works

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

## 📏 Board rules

- The hero shows the soonest upcoming train overall, with a big countdown
  and a big direction (`Heading to NYC` / `Heading to NJ`).
- Trains are grouped `To New York` / `To New Jersey`.
- **Feed-only:** the board shows exactly what the feed lists. It never
  invents or estimates a train from neighbouring stations. What you see is
  what the Port Authority says — no guessing, no ghost trains. 👻🚫
- **Stale trains:** a train more than 60 seconds past its arrival time is
  dropped from the board. `Due` shows only within ±60 seconds of arrival.
  Trains with no ETA (e.g. `Delayed`) still show with the feed's wording.
- If a direction has no trains, its heading stays visible with an honest
  "No trains listed right now" note — the heading is never hidden.
- Auto-refreshes every 30 seconds while open; the Refresh button forces one.
- The station picker is an in-page list (no native `<select>`). A manual
  pick is remembered in `localStorage` — it wins within a session and is
  what the board falls back to if the location can't be read.
- **Open-time auto-locate (board v10):** every time you open the board,
  it first shows a "Locating…" screen, takes a fresh live location read,
  and only then loads the nearest station's trains. It never shows the
  old station's trains while a locate is still running. If the location
  can't be read, it falls back to your remembered station (or Grove
  Street) and says so in a banner, rather than quietly pretending the
  old trains are fresh.
- **"Use my location" button:** taps it does a fresh live location read
  (never a cached position) and only then loads that station's trains —
  the board waits for the fresh fix instead of fetching from the old
  station while the locate is still running. If the location can't be
  read, it says so on screen and keeps showing the current station
  rather than quietly pretending the old trains are fresh.

## 🗂️ Files

| File | What it does |
| --- | --- |
| `server.js` | Dependency-free Node server: serves the page and proxies the feed at `/api/departures`. |
| `index.html` | Board markup: header, station picker button, hero, direction groups, refresh, footer, picker sheet. |
| `app.js` | All client logic: fetching, countdowns, stale-train rule, picker, geolocation. |
| `styles.css` | Dark theme, large type, responsive narrow column. |
| `AGENTS.md` | Notes for an AI agent picking this repo up. |
| `LICENSE` | MIT License. |
| `screenshots/` | Board screenshots (desktop, Charm, picker) + the script that takes them. |
| `assets/` | Images used by the README: Bender artwork, the Ash & Bender portrait, and Muse / Charm product photos. |

## 🤖 For agents

If you are an AI agent grabbing this repo to install or run it, read
[`AGENTS.md`](AGENTS.md) — it has the exact commands, the file map, the
board rules that must not change, and how to verify it works.

## ✅ Verify it works

```bash
node server.js &
curl -s "http://localhost:3000/api/departures?station=GRV" | head -c 400
curl -s -o /dev/null -w "%{http_code}\n" http://localhost:3000/
```

The first command should return live JSON with Grove Street departures; the
second should return `200`.

---

## 🙏 Credits

Inspired by [Muse Charm Apps — Demo & Design Guide](https://github.com/jdtimothy/muse-charm-apps-demo) by [Joshua Timothy (@jdtimothy)](https://github.com/jdtimothy) — the measured 480×480 design guide, safe zones, notch geometry and sensor patterns for building apps for the Muse Charm.

*Made with ☕ in Jersey City, for everyone standing on a PATH platform
wondering where their train is.* 🚇💨
