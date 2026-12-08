'use strict';

// Grove Street PATH departures board — client.
// Plain JS, no framework. Talks only to this repo's own server
// (GET /api/departures?station=GRV), which proxies the Port Authority feed.

const STATIONS = [
  { code: 'NWK', name: 'Newark', lat: 40.7347, lon: -74.1635 },
  { code: 'HAR', name: 'Harrison', lat: 40.7415, lon: -74.1559 },
  { code: 'JSQ', name: 'Journal Square', lat: 40.7323, lon: -74.0627 },
  { code: 'GRV', name: 'Grove Street', lat: 40.7195, lon: -74.0430 },
  { code: 'NEW', name: 'Newport', lat: 40.7249, lon: -74.0340 },
  { code: 'EXP', name: 'Exchange Place', lat: 40.7167, lon: -74.0431 },
  { code: 'HOB', name: 'Hoboken', lat: 40.7348, lon: -74.0295 },
  { code: 'WTC', name: 'World Trade Center', lat: 40.7127, lon: -74.0099 },
  { code: 'CHR', name: 'Christopher Street', lat: 40.7333, lon: -74.0047 },
  { code: '09S', name: '9th Street', lat: 40.7340, lon: -74.0029 },
  { code: '14S', name: '14th Street', lat: 40.7377, lon: -74.0017 },
  { code: '23S', name: '23rd Street', lat: 40.7413, lon: -74.0008 },
  { code: '33S', name: '33rd Street', lat: 40.7492, lon: -73.9880 },
];

const DEFAULT_STATION = 'GRV';
const STORE_KEY = 'path-board-station';
const REFRESH_MS = 30_000;
const GRACE_MS = 60_000; // stale-train rule: drop trains >60s past arrival

const $ = (id) => document.getElementById(id);

const saved = localStorage.getItem(STORE_KEY);
let station = saved || DEFAULT_STATION;
let manualPick = Boolean(saved);
let trains = []; // { label: 'ToNY'|'ToNJ', headSign, lineColor, message, arrivalAt (ms) | null }
let updatedAt = null;
let lastError = false;

function stationByCode(code) {
  return (
    STATIONS.find((s) => s.code === code) ||
    STATIONS.find((s) => s.code === DEFAULT_STATION)
  );
}

function escapeHtml(str) {
  return String(str).replace(/[&<>"']/g, (c) =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );
}

function fmtTime(date) {
  let h = date.getHours();
  const m = String(date.getMinutes()).padStart(2, '0');
  const ap = h >= 12 ? 'PM' : 'AM';
  h = h % 12 || 12;
  return `${h}:${m} ${ap}`;
}

function haversineMi(lat1, lon1, lat2, lon2) {
  const R = 3958.8; // Earth radius in miles
  const toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

function nearestStation(lat, lon) {
  let best = null;
  let bestD = Infinity;
  for (const s of STATIONS) {
    const d = haversineMi(lat, lon, s.lat, s.lon);
    if (d < bestD) {
      bestD = d;
      best = s;
    }
  }
  return { station: best, miles: bestD };
}

function setStatus(text) {
  $('statusLine').textContent = text || '';
}

// lineColor is "D93A30" or "4D92FB,FF9900" (two-colour line). Returns the
// inner segments for a .chip element.
function chipSegments(lineColor) {
  const colors = String(lineColor || '')
    .split(',')
    .map((c) => c.trim())
    .filter(Boolean);
  return colors
    .map((c) => `<span style="background:#${escapeHtml(c)}"></span>`)
    .join('');
}

async function loadDepartures() {
  try {
    const res = await fetch(`/api/departures?station=${station}`);
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const data = await res.json();
    // arrival = fetch time + secondsToArrival (the feed's countdowns are
    // relative to when the feed was generated).
    const fetchedAt = Date.parse(data.updatedAt) || Date.now();
    updatedAt = new Date(fetchedAt);
    trains = [];
    for (const dest of data.destinations || []) {
      for (const m of dest.messages || []) {
        const secs = parseInt(m.secondsToArrival, 10);
        trains.push({
          label: dest.label, // ToNY | ToNJ
          headSign: m.headSign || '',
          lineColor: m.lineColor || '',
          message: m.arrivalTimeMessage || '',
          arrivalAt: Number.isFinite(secs) ? fetchedAt + secs * 1000 : null,
        });
      }
    }
    trains.sort((a, b) => (a.arrivalAt ?? Infinity) - (b.arrivalAt ?? Infinity));
    lastError = false;
  } catch (err) {
    lastError = true; // keep the previous trains; the footer notes the failure
  }
  render();
}

// Board rule: drop any train more than 60 seconds past its arrival time.
// Trains with no ETA (e.g. "Delayed") are never dropped.
function visibleTrains(list) {
  const now = Date.now();
  return list.filter((t) => t.arrivalAt === null || t.arrivalAt >= now - GRACE_MS);
}

// "Due" only within +/-60s of arrival. No-ETA trains show the feed's wording.
function countdownLabel(t) {
  if (t.arrivalAt === null) return t.message || '—';
  const diff = t.arrivalAt - Date.now();
  if (Math.abs(diff) <= GRACE_MS) return 'Due';
  const mins = Math.round(diff / 60000);
  return mins <= 0 ? 'Due' : `${mins} min`;
}

function heroMinutes(t) {
  if (t.arrivalAt === null) return { big: '—', unit: '' };
  const diff = t.arrivalAt - Date.now();
  if (Math.abs(diff) <= GRACE_MS) return { big: 'Due', unit: '' };
  return { big: String(Math.max(0, Math.round(diff / 60000))), unit: 'min' };
}

function renderGroup(listEl, emptyEl, list) {
  const vis = visibleTrains(list);
  emptyEl.hidden = vis.length > 0;
  listEl.innerHTML = vis
    .map((t) => {
      const time = t.arrivalAt === null ? '' : fmtTime(new Date(t.arrivalAt));
      return `<li class="train-row"><span class="chip">${chipSegments(t.lineColor)}</span>
        <span class="train-main"><span class="train-head">${escapeHtml(t.headSign)}</span>
        <span class="train-time">${escapeHtml(time)}</span></span>
        <span class="train-count">${escapeHtml(countdownLabel(t))}</span></li>`;
    })
    .join('');
}

function render() {
  const s = stationByCode(station);
  $('stationName').textContent = s.name.toUpperCase();
  $('pickerCurrent').textContent = s.name;
  $('clock').textContent = fmtTime(new Date());

  const ny = trains.filter((t) => t.label === 'ToNY');
  const nj = trains.filter((t) => t.label === 'ToNJ');
  const next = visibleTrains(trains)[0];

  if (next) {
    const m = heroMinutes(next);
    $('heroMinutes').textContent = m.big;
    $('heroMinUnit').textContent = m.unit;
    $('heroDir').textContent = next.label === 'ToNY' ? 'NYC' : 'NJ';
    $('heroChip').innerHTML = chipSegments(next.lineColor);
    $('heroHeadSign').textContent = next.headSign;
    $('heroArrives').textContent =
      next.arrivalAt === null
        ? next.message
        : `Arrives ${fmtTime(new Date(next.arrivalAt))}`;
  } else {
    $('heroMinutes').textContent = '—';
    $('heroMinUnit').textContent = '';
    $('heroDir').textContent = '—';
    $('heroChip').innerHTML = '';
    $('heroHeadSign').textContent = 'No upcoming trains';
    $('heroArrives').textContent = '';
  }

  renderGroup($('listNY'), $('emptyNY'), ny);
  renderGroup($('listNJ'), $('emptyNJ'), nj);

  $('updatedLine').textContent = lastError
    ? 'Port Authority PATH · update failed — showing last data'
    : updatedAt
      ? `Port Authority PATH · updated ${fmtTime(updatedAt)}`
      : 'Port Authority PATH';
}

// ---- station picker (in-page list, no native <select>) ----

function buildStationList() {
  const ul = $('stationList');
  ul.innerHTML = '';
  for (const s of STATIONS) {
    const li = document.createElement('li');
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.dataset.code = s.code;
    btn.innerHTML = `<span>${escapeHtml(s.name)}</span><span class="tick" aria-hidden="true">${s.code === station ? '✓' : ''}</span>`;
    btn.addEventListener('click', () => pickStation(s.code));
    li.appendChild(btn);
    ul.appendChild(li);
  }
}

function openSheet() {
  buildStationList();
  $('sheetBackdrop').hidden = false;
}

function closeSheet() {
  $('sheetBackdrop').hidden = true;
}

function pickStation(code) {
  station = code;
  manualPick = true; // a manual pick wins over geolocation for this session
  localStorage.setItem(STORE_KEY, code);
  hideFallbackBanner();
  setStatus(`Station picked by you · remembered`);
  closeSheet();
  loadDepartures();
}

// ---- geolocation: live read only, never a cached position ----

// A live location read. maximumAge: 0 means the browser must take a fresh
// fix — a stale cached position is not good enough for picking a station.
function getLivePosition() {
  return new Promise((resolve, reject) => {
    if (!('geolocation' in navigator)) {
      reject(new Error('geolocation unsupported'));
      return;
    }
    navigator.geolocation.getCurrentPosition(resolve, reject, {
      timeout: 10000,
      maximumAge: 0,
      enableHighAccuracy: true,
    });
  });
}

function applyPosition(pos) {
  const { station: n, miles } = nearestStation(
    pos.coords.latitude,
    pos.coords.longitude,
  );
  const changed = n.code !== station;
  station = n.code;
  setStatus(`Nearest station: ${n.name} (${miles.toFixed(1)} mi)`);
  return changed;
}

// "Use my location" button. The fix: wait for the fresh location result
// BEFORE fetching departures. The old behaviour fetched from the stored
// station while the locate was still pending, so the board could show the
// wrong station's trains. If the locate fails, say so honestly on screen
// and keep the old station — fetch nothing, change nothing.
async function locateNow() {
  const btn = $('locateButton');
  btn.disabled = true;
  setStatus('Finding your location…');
  try {
    const pos = await getLivePosition();
    // A fresh locate wins over a stored manual pick.
    manualPick = false;
    localStorage.removeItem(STORE_KEY);
    hideFallbackBanner();
    applyPosition(pos);
    await loadDepartures(); // only now, with the fresh station set
  } catch (err) {
    const msg = `Couldn't get your location — still showing ${stationByCode(station).name}. Check location permission and try again.`;
    setStatus(msg);
    showFallbackBanner(msg);
  } finally {
    btn.disabled = false;
  }
}

// Fallback banner (board v10): an honest on-screen notice when the board
// could not read the location and fell back to the remembered station.
function showFallbackBanner(text) {
  const b = $('fallbackBanner');
  b.textContent = text;
  b.hidden = false;
}

function hideFallbackBanner() {
  $('fallbackBanner').hidden = true;
}

// Open-time auto-locate (board v10). Every time the board opens it first
// shows a "Locating…" screen and takes a fresh live location read, then
// loads the nearest station's trains. Nothing is fetched before the locate
// resolves — the board must never show the remembered station's trains
// while a locate is still pending. A fresh locate wins over a stored
// manual pick. If the locate fails, fall back to the remembered station
// (a stored manual pick, otherwise Grove Street), show an honest banner
// saying so, and only then fetch departures.
async function locateOnOpen() {
  const overlay = $('locatingOverlay');
  overlay.hidden = false;
  try {
    const pos = await getLivePosition();
    // A fresh locate wins over a stored manual pick.
    manualPick = false;
    localStorage.removeItem(STORE_KEY);
    hideFallbackBanner();
    applyPosition(pos);
  } catch (err) {
    const s = stationByCode(station);
    const msg = `Couldn't get your location — showing ${s.name} instead.`;
    setStatus(msg);
    showFallbackBanner(msg);
  } finally {
    overlay.hidden = true;
  }
  await loadDepartures();
}

// ---- init ----

$('pickerButton').addEventListener('click', openSheet);
$('sheetClose').addEventListener('click', closeSheet);
$('sheetBackdrop').addEventListener('click', (e) => {
  if (e.target === $('sheetBackdrop')) closeSheet();
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') closeSheet();
});
$('refreshButton').addEventListener('click', loadDepartures);
$('locateButton').addEventListener('click', locateNow);

setInterval(render, 1000); // keep the clock and countdowns ticking

// Open-time auto-locate first (board v10): the board shows "Locating…"
// and takes a fresh live read before any departures are fetched. The
// 30s refresh starts only after the locate has resolved, so the board
// never fetches the remembered station's trains while a locate is pending.
locateOnOpen().then(() => {
  setInterval(loadDepartures, REFRESH_MS);
});
