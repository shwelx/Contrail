import { supabase, SUPABASE_URL } from "../../core/supabase.js";
import { toast } from "../../core/dom.js";
import { emit } from "../../core/bus.js";
import { map } from "../../map/map.js";
import { aircraft, upsertAircraft, removeAircraft, selectedId, active } from "./store.js";

const LIVE_COLUMNS =
  "icao24,callsign,origin_country,lat,lon,baro_altitude_m,velocity_ms,heading_deg,vertical_rate_ms,on_ground,observed_at,registration,aircraft_type";

export const BBOX = [[-76.0, 39.5], [-71.5, 42.5]]; // the recorded area, same box as the ingest function

export let lastUpdate = null;
export let realtimeDown = false;
// "home": over New York, from our database with history and live updates.
// "away": anywhere else, fetched live from the planes-near function.
// "far": zoomed out too far to pick an area; New York's planes stay up.
export let area = { mode: "home" };

// planes over watched countries, filled in by the watchlist
export const countryPlanes = new Map(); // icao24 -> { row, at }

// Replaces the area's planes wholesale, so planes that left (and deletes
// missed while the tab slept) disappear too.
let areaRows = [];
function showOnly(rows) {
  areaRows = rows;
  lastUpdate = new Date();
  applyRows();
}
// what's on the map = the area in view + planes over watched countries
export function applyRows() {
  const rows = new Map(areaRows.map((a) => [a.icao24, a]));
  for (const [icao24, { row }] of countryPlanes) if (!rows.has(icao24)) rows.set(icao24, row);
  for (const icao24 of [...aircraft.keys()]) if (!rows.has(icao24)) removeAircraft(icao24);
  rows.forEach(upsertAircraft);
  emit("changed");
}

async function loadLive() {
  if (area.mode === "away") return loadAway();
  const { data, error } = await supabase.from("live_aircraft").select(LIVE_COLUMNS);
  if (error) { toast(`Couldn't load flights: ${error.message}`, "error"); return; }
  showOnly(data);
}

export async function planesNear(lat, lon) {
  // the function snaps to a 1° grid anyway
  const res = await fetch(`${SUPABASE_URL}/functions/v1/planes-near?lat=${Math.round(lat)}&lon=${Math.round(lon)}`);
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body.error ?? `HTTP ${res.status}`);
  return Array.isArray(body.planes) ? body.planes : [];
}

async function loadAway() {
  const { lat, lon } = area;
  try {
    const planes = await planesNear(lat, lon);
    if (area.mode === "away" && area.lat === lat && area.lon === lon) showOnly(planes);
  } catch (err) {
    toast(`Couldn't load planes here: ${err.message}`, "error");
  }
}

export const HOME = { lamin: 38.8, lomin: -77.0, lamax: 43.2, lomax: -70.5 }; // the recorded box plus a margin
function areaFromMap() {
  const c = map.getCenter();
  if (map.getZoom() < 5) return { mode: "far" };
  if (c.lat >= HOME.lamin && c.lat <= HOME.lamax && c.lng >= HOME.lomin && c.lng <= HOME.lomax) return { mode: "home" };
  return { mode: "away", lat: Math.round(c.lat), lon: Math.round(c.lng) }; // same 1° grid as the function
}
let moveTimer = null;
map.on("moveend", () => {
  clearTimeout(moveTimer);
  moveTimer = setTimeout(() => {
    if (!active) return;
    const next = areaFromMap();
    const wasAway = area.mode === "away";
    const changed = next.mode !== area.mode || next.lat !== area.lat || next.lon !== area.lon;
    if (!changed) return;
    if (next.mode === "far" && !wasAway) { area = next; emit("changed"); return; }
    area = next;
    if (selectedId && next.mode !== "away") emit("deselect");
    loadLive();
  }, 400);
});
setInterval(() => { if (active && area.mode === "away" && !document.hidden) loadAway(); }, 20_000);

loadLive();
// The ingest function broadcasts one "update" per run; we then reload the
// live table in a single request.
// Reloads are throttled to one per 15 s.
let lastBroadcastLoad = 0;
supabase
  .channel("live", { config: { private: true } })
  .on("broadcast", { event: "update" }, () => {
    if (!active || area.mode === "away" || Date.now() - lastBroadcastLoad < 15_000) return;
    lastBroadcastLoad = Date.now();
    loadLive();
  })
  .subscribe((status) => {
    if (status === "SUBSCRIBED") { realtimeDown = false; if (active) loadLive(); }
    if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") { realtimeDown = true; emit("changed"); }
  });
// if realtime can't connect, fall back to plain polling
setInterval(() => { if (active && realtimeDown) loadLive(); }, 60_000);

// the page may open somewhere else (a shared link), not just over New York
export function startFromMapView() {
  const start = areaFromMap();
  if (start.mode !== "home") { area = start; loadLive(); emit("changed"); }
}

// back from another mode: pick up wherever the map is now
export function resumeData() {
  const next = areaFromMap();
  if (next.mode !== "far") area = next;
  loadLive();
}
