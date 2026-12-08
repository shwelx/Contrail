import { toast, reducedMotion } from "../../core/dom.js";
import { emit } from "../../core/bus.js";
import { map, padding } from "../../map/map.js";
import { setWatchTest, active } from "../planes/store.js";
import { countryPlanes, applyRows, planesNear } from "../planes/data.js";

export let watchRules = [];
export function setWatchRules(rules) { watchRules = rules; }

setWatchTest(isWatched);
export function isWatched(a) {
  return watchRules.some((w) =>
    (w.kind === "icao24" && a.icao24 === w.value.toLowerCase()) ||
    (w.kind === "callsign_prefix" && (a.callsign ?? "").toUpperCase().startsWith(w.value.toUpperCase()))) ||
    overWatchedCountry(a);
}

// A country on the watchlist means "planes flying over it". Outlines are
// Natural Earth 1:50m (world-atlas), fetched the first time they're needed.
export let countryDB = null; // lower-case name -> { name, parts: [{ rings, bbox }] }
let countriesP = null;
export function loadCountries() {
  countriesP ??= (async () => {
    const res = await fetch("https://cdn.jsdelivr.net/npm/world-atlas@2.0.2/countries-50m.json");
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const db = new Map();
    for (const { name, polys } of decodeTopology(await res.json())) {
      const parts = polys.map((rings) => {
        const bbox = [180, 90, -180, -90];
        for (const [x, y] of rings[0]) {
          bbox[0] = Math.min(bbox[0], x); bbox[1] = Math.min(bbox[1], y);
          bbox[2] = Math.max(bbox[2], x); bbox[3] = Math.max(bbox[3], y);
        }
        return { rings, bbox };
      });
      db.set(name.toLowerCase(), { name, parts });
    }
    countryDB = db;
    countryVersion++;
    emit("changed");
    return db;
  })().catch((err) => { countriesP = null; throw err; });
  return countriesP;
}

// The outlines come as TopoJSON: shared borders stored once as delta-encoded
// "arcs", and each ring a list of arc indices (~i means the arc reversed).
// Decoding it here saves loading a library for it.
function decodeTopology(topo) {
  const { scale: [sx, sy], translate: [tx, ty] } = topo.transform;
  const arcs = topo.arcs.map((arc) => {
    let x = 0, y = 0;
    return arc.map(([dx, dy]) => [(x += dx) * sx + tx, (y += dy) * sy + ty]);
  });
  const ring = (ids) => ids.flatMap((i, n) => {
    const pts = i < 0 ? [...arcs[~i]].reverse() : arcs[i];
    return n ? pts.slice(1) : pts;
  });
  return topo.objects.countries.geometries
    .filter((g) => g.properties?.name && (g.type === "Polygon" || g.type === "MultiPolygon"))
    .map((g) => ({
      name: String(g.properties.name),
      polys: g.type === "Polygon" ? [g.arcs.map(ring)] : g.arcs.map((p) => p.map(ring)),
    }));
}

function inRing(x, y, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i], [xj, yj] = ring[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}
function inCountry(c, lon, lat) {
  return c.parts.some(({ rings, bbox }) =>
    lon >= bbox[0] && lon <= bbox[2] && lat >= bbox[1] && lat <= bbox[3] &&
    inRing(lon, lat, rings[0]) && !rings.slice(1).some((hole) => inRing(lon, lat, hole)));
}
// The 1:50m coastline is rough (it puts parts of Istanbul in the sea), and
// airspace includes territorial waters, so a plane counts when it's within
// about 20 km (0.2°) of the outline too.
const BUFFER = [[0, 0], [0.2, 0], [-0.2, 0], [0, 0.2], [0, -0.2], [0.14, 0.14], [-0.14, 0.14], [0.14, -0.14], [-0.14, -0.14]];
function overAny(countries, lon, lat) {
  if (!countries.length) return false;
  const kx = 1 / Math.max(Math.cos((lat * Math.PI) / 180), 0.2);
  return BUFFER.some(([dx, dy]) => countries.some((c) => inCountry(c, lon + dx * kx, lat + dy)));
}
const watchedCountries = () => countryDB
  ? watchRules.filter((w) => w.kind === "country").map((w) => countryDB.get(w.value.toLowerCase())).filter(Boolean)
  : [];

// isWatched runs for every plane on every draw, so remember the answer
// until the plane moves or the watched countries change.
let countryVersion = 0;
const countryHit = new WeakMap();
function overWatchedCountry(a) {
  if (!countryDB || a.lat == null) return false;
  const key = `${countryVersion}|${a.lat}|${a.lon}`;
  const hit = countryHit.get(a);
  if (hit?.key === key) return hit.val;
  const val = overAny(watchedCountries(), a.lon, a.lat);
  countryHit.set(a, { key, val });
  return val;
}

// The flight API only answers "planes within 250 nm of a point", so each
// watched country is covered with a grid of those circles, asked one at a
// time (adsb.fi allows one request a second). Planes found over a watched
// country are kept on the map alongside whatever area is in view.
let countryLoopId = 0;
let countryKey = "";
const sleep = (ms) => new Promise((res) => setTimeout(res, ms));

function circlesFor(c) {
  const STEP = 5.5; // degrees of latitude between centres; each circle reaches ~4.1°
  const out = [];
  for (const { rings, bbox: [x0, y0, x1, y1] } of c.parts) {
    const nLat = Math.max(1, Math.ceil((y1 - y0) / STEP));
    for (let i = 0; i < nLat; i++) {
      const lat = y0 + ((y1 - y0) / nLat) * (i + 0.5);
      const lonStep = STEP / Math.max(Math.cos((lat * Math.PI) / 180), 0.2);
      const nLon = Math.max(1, Math.ceil((x1 - x0) / lonStep));
      for (let k = 0; k < nLon; k++) {
        const lon = x0 + ((x1 - x0) / nLon) * (k + 0.5);
        const kx = Math.cos((lat * Math.PI) / 180);
        const near = inCountry(c, lon, lat) || rings[0].some(([x, y]) => Math.hypot((x - lon) * kx, y - lat) < 4);
        if (near) out.push([Math.round(lat), Math.round(lon)]);
      }
    }
  }
  return out;
}

function syncCountryPlanes() {
  const names = watchRules.filter((w) => w.kind === "country" && !w.pending).map((w) => w.value.toLowerCase()).sort();
  const key = names.join("|");
  if (key === countryKey) return;
  countryKey = key;
  const id = ++countryLoopId;
  if (!names.length) { countryPlanes.clear(); applyRows(); return; }
  loadCountries().then(() => countryLoop(id)).catch((err) => toast(`Couldn't load country outlines: ${err.message}`, "error"));
}

async function countryLoop(id) {
  const seen = new Set();
  const circles = watchedCountries().flatMap(circlesFor).filter(([lat, lon]) => {
    const k = `${lat},${lon}`;
    if (seen.has(k) || Math.abs(lat) > 85) return false;
    seen.add(k);
    return true;
  }).slice(0, 150);
  // drop planes from countries that are no longer watched
  for (const [icao24, { row }] of countryPlanes) if (!overWatchedCountry(row)) countryPlanes.delete(icao24);
  applyRows();
  while (id === countryLoopId) {
    const passStart = Date.now();
    for (const [lat, lon] of circles) {
      while ((document.hidden || !active) && id === countryLoopId) await sleep(2000);
      if (id !== countryLoopId) return;
      try {
        const now = Date.now();
        for (const row of await planesNear(lat, lon)) {
          if (overWatchedCountry(row)) countryPlanes.set(row.icao24, { row, at: now });
        }
      } catch { /* rate limited or down: the next pass tries again */ }
      if (id !== countryLoopId) return;
      for (const [icao24, { at }] of countryPlanes) if (Date.now() - at > 180_000) countryPlanes.delete(icao24);
      applyRows();
      await sleep(1100);
    }
    await sleep(Math.max(0, 30_000 - (Date.now() - passStart)));
  }
}

export function flyToCountry(name) {
  const c = countryDB?.get(name.toLowerCase());
  if (!c) return;
  // the biggest piece, so France means France and not France plus Guiana
  const size = ({ bbox: [x0, y0, x1, y1] }) => (x1 - x0) * (y1 - y0);
  const { bbox } = c.parts.reduce((best, p) => (size(p) > size(best) ? p : best));
  map.fitBounds([[bbox[0], bbox[1]], [bbox[2], bbox[3]]], { padding: padding(), maxZoom: 7, duration: reducedMotion ? 0 : 1200 });
}

// call after the rules change: re-test planes and refetch watched countries
export function rulesChanged() {
  countryVersion++;
  syncCountryPlanes();
}
