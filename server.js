// server.js — tiny dependency-free server for the PATH departures board.
// Node 18+ (uses the built-in http module and global fetch). No npm deps.
//
// Why a server at all? The Port Authority feed
//   https://www.panynj.gov/bin/portauthority/ridepath.json
// sends no CORS headers, so a page opened directly in a browser cannot fetch
// it. This server fetches the feed server-side and serves both the page and
// a JSON endpoint, so the board works when run locally:
//
//   node server.js
//   open http://localhost:3000
'use strict';

const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

const PORT = process.env.PORT || 3000;
const FEED_URL = 'https://www.panynj.gov/bin/portauthority/ridepath.json';

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
};

// Small in-memory cache so a burst of refreshes doesn't hammer the feed.
let cache = { at: 0, data: null };
const CACHE_MS = 15_000;

async function fetchFeed() {
  const now = Date.now();
  if (cache.data && now - cache.at < CACHE_MS) return cache.data;
  const res = await fetch(FEED_URL, {
    headers: { 'User-Agent': 'grove-street-path-board/1.0' },
  });
  if (!res.ok) throw new Error(`feed HTTP ${res.status}`);
  const data = await res.json();
  cache = { at: now, data };
  return data;
}

function sendJson(res, status, obj) {
  const body = JSON.stringify(obj);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  res.end(body);
}

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, `http://localhost:${PORT}`);

    // GET /api/departures?station=GRV
    // Returns { station, updatedAt, destinations } for one station, straight
    // from the live Port Authority feed. No trains are invented or estimated.
    if (url.pathname === '/api/departures') {
      const station = (url.searchParams.get('station') || 'GRV').toUpperCase();
      const feed = await fetchFeed();
      const entry = (feed.results || []).find(
        (r) => r.consideredStation === station,
      );
      if (!entry) {
        return sendJson(res, 404, { error: `no feed entry for station ${station}` });
      }
      return sendJson(res, 200, {
        station,
        updatedAt: new Date().toISOString(),
        destinations: entry.destinations || [],
      });
    }

    // Static files: /, /index.html, /app.js, /styles.css
    const rel = url.pathname === '/' ? 'index.html' : decodeURIComponent(url.pathname).slice(1);
    const filePath = path.normalize(path.join(__dirname, rel));
    if (!filePath.startsWith(__dirname)) {
      res.writeHead(403);
      return res.end('Forbidden');
    }
    if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
      res.writeHead(404);
      return res.end('Not found');
    }
    res.writeHead(200, {
      'Content-Type': MIME[path.extname(filePath)] || 'application/octet-stream',
    });
    fs.createReadStream(filePath).pipe(res);
  } catch (err) {
    console.error(err);
    if (req.url.startsWith('/api/')) {
      return sendJson(res, 502, { error: 'failed to fetch PATH feed' });
    }
    res.writeHead(500);
    res.end('Server error');
  }
});

server.listen(PORT, () => {
  console.log(`PATH departures board at http://localhost:${PORT}`);
});
