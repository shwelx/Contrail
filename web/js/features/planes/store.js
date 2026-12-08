import { map, empty } from "../../map/map.js";
import { reducedMotion } from "../../core/dom.js";
import { on, emit } from "../../core/bus.js";
import { titleOf } from "./format.js";

export const aircraft = new Map();
export const offsets = new Map(); // icao24 -> correction still being blended in
export const trails = new Map();

// false while another mode is on: no drawing, no loading
export let active = true;
export function setActive(on) { active = on; requestDraw(); }

export let selectedId = null;
export function setSelectedId(id) { selectedId = id; }

// Whether a plane is on the user's watchlist; the watchlist sets the real test.
let watchTest = () => false;
export const isWatched = (a) => watchTest(a);
export function setWatchTest(fn) { watchTest = fn; }

// Between reports each plane keeps flying along its heading at its last
// speed (at most 90 s ahead). When a new report lands, the gap between
// where we drew it and where it really is closes over a second.
const BLEND_MS = 1000;
const ease = (t) => 1 - (1 - t) ** 3;
function predict(a, now = Date.now()) {
  if (a.on_ground || a.velocity_ms == null || a.heading_deg == null) return [a.lon, a.lat];
  const dt = Math.min(90, Math.max(0, (now - Date.parse(a.observed_at)) / 1000));
  const metres = a.velocity_ms * dt;
  const h = (Number(a.heading_deg) * Math.PI) / 180;
  return [
    a.lon + (metres * Math.sin(h)) / (111_320 * Math.cos((a.lat * Math.PI) / 180)),
    a.lat + (metres * Math.cos(h)) / 111_320,
  ];
}
function positionOf(id) {
  const a = aircraft.get(id);
  if (!a) return null;
  const p = predict(a);
  const o = offsets.get(id);
  if (!o) return p;
  const t = (performance.now() - o.t0) / BLEND_MS;
  if (t >= 1) { offsets.delete(id); return p; }
  const k = 1 - ease(t);
  return [p[0] + o.dx * k, p[1] + o.dy * k];
}

// Contrails are drawn to a fixed length on screen (longer for faster
// planes), so they read the same at every zoom level.
function contrail(a, pos, watched) {
  const lat = (pos[1] * Math.PI) / 180;
  const metresPerPx = (40_075_016 * Math.cos(lat)) / (512 * 2 ** map.getZoom());
  const len = 90 * metresPerPx * Math.min(1.3, Math.max(0.5, (a.velocity_ms ?? 220) / 230));
  const h = (Number(a.heading_deg) * Math.PI) / 180;
  const tail = [pos[0] - (len * Math.sin(h)) / (111_320 * Math.cos(lat)), pos[1] - (len * Math.cos(h)) / 111_320];
  return { type: "Feature", geometry: { type: "LineString", coordinates: [tail, pos] }, properties: { watched } };
}

function drawPlanes() {
  const src = map.getSource("planes");
  if (!src) return;
  const features = [];
  const streaks = [];
  for (const a of aircraft.values()) {
    const watched = isWatched(a);
    const pos = positionOf(a.icao24);
    if (!a.on_ground && a.heading_deg != null) streaks.push(contrail(a, pos, watched));
    features.push({
      type: "Feature",
      geometry: { type: "Point", coordinates: pos },
      properties: {
        id: a.icao24,
        heading: Number(a.heading_deg) || 0,
        icon: watched ? "plane-watch" : a.on_ground ? "plane-ground" : "plane-air",
        watched, ground: Boolean(a.on_ground), selected: a.icao24 === selectedId,
        label: titleOf(a),
      },
    });
  }
  src.setData({ type: "FeatureCollection", features });
  map.getSource("contrails")?.setData({ type: "FeatureCollection", features: streaks });
  drawTrail();
}

// Redraw a few times a second; more often is wasted on GeoJSON updates,
// and planes move well under a pixel per frame anyway.
let dirty = true, lastDraw = 0;
export function requestDraw() { dirty = true; }
function loop(ts) {
  const every = reducedMotion ? 2000 : aircraft.size > 300 ? 120 : 60;
  if (active && (dirty || ts - lastDraw > every)) { drawPlanes(); lastDraw = ts; dirty = false; }
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);

export function drawTrail() {
  const src = map.getSource("trail");
  if (!src) return;
  const pts = selectedId ? [...(trails.get(selectedId) ?? [])] : [];
  const cur = selectedId && positionOf(selectedId);
  if (cur) { pts.pop(); pts.push(cur); }
  src.setData(pts.length > 1
    ? { type: "Feature", geometry: { type: "LineString", coordinates: pts }, properties: {} }
    : empty);
}

export function upsertAircraft(a) {
  if (aircraft.get(a.icao24) === a) return; // unchanged row: keep its blend running
  const before = positionOf(a.icao24);
  aircraft.set(a.icao24, a);
  const after = predict(a);
  const gap = before && Math.abs(before[0] - after[0]) + Math.abs(before[1] - after[1]);
  if (before && !reducedMotion && gap < 1.5) offsets.set(a.icao24, { dx: before[0] - after[0], dy: before[1] - after[1], t0: performance.now() });
  else offsets.delete(a.icao24);
  const to = [a.lon, a.lat];

  const trail = trails.get(a.icao24) ?? [];
  const last = trail[trail.length - 1];
  if (!last || last[0] !== to[0] || last[1] !== to[1]) trail.push(to);
  if (trail.length > 240) trail.shift();
  trails.set(a.icao24, trail);
  requestDraw();
}

export function removeAircraft(icao24) {
  aircraft.delete(icao24);
  offsets.delete(icao24);
  trails.delete(icao24);
  if (icao24 === selectedId) emit("deselect");
  requestDraw();
}
on("render", requestDraw);
