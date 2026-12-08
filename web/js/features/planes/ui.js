import { supabase } from "../../core/supabase.js";
import { $, esc, reducedMotion, replay } from "../../core/dom.js";
import { ago } from "../../core/format.js";
import { on, emit } from "../../core/bus.js";
import { signedIn } from "../../core/session.js";
import { map, padding } from "../../map/map.js";
import { setCollapsed, showTab } from "../../ui/panel.js";
import { watchRules } from "../watchlist/rules.js";
import { airlinerSvg } from "./icons.js";
import { aircraft, trails, selectedId, setSelectedId, isWatched, requestDraw, drawTrail } from "./store.js";
import { area, lastUpdate, realtimeDown, startFromMapView } from "./data.js";
import { AIRLINES, airlineCode, airlineName, typeName, realCallsign, titleOf, fmtAlt, summary } from "./format.js";

$("legend").innerHTML = [["#bdbdbd", "In the air"], ["#ffffff", "On your watchlist"], ["#5a5a5a", "On the ground"]]
  .map(([fill, label]) => `<span>${airlinerSvg(fill, 18, 0, "#000")}${label}</span>`).join("");

const tip = new maplibregl.Popup({ closeButton: false, closeOnClick: false, offset: 14, className: "plane-tip" });
// map hover, click and the first load; call once the plane layers exist
export function wirePlaneMap() {
  map.on("mousemove", "planes", (e) => {
    map.getCanvas().style.cursor = "pointer";
    const a = aircraft.get(e.features[0].properties.id);
    if (!a) return;
    tip.setLngLat(e.features[0].geometry.coordinates)
      .setHTML(`${esc(titleOf(a))}<span>${esc(fmtAlt(a))}</span>`).addTo(map);
  });
  map.on("mouseleave", "planes", () => { map.getCanvas().style.cursor = ""; tip.remove(); });
  startFromMapView();
  map.on("click", (e) => {
    const box = [[e.point.x - 8, e.point.y - 8], [e.point.x + 8, e.point.y + 8]];
    const hit = map.queryRenderedFeatures(box, { layers: ["planes"] })[0];
    select(hit ? hit.properties.id : null);
  });
  requestDraw();
}

function countTo(el, value) {
  if (value == null) { el.textContent = "–"; delete el.dataset.v; return; }
  const from = el.dataset.v == null ? value : Number(el.dataset.v);
  if (from === value && el.textContent !== "–") return;
  el.dataset.v = value;
  if (reducedMotion || from === value) { el.textContent = value; return; }
  replay(el, "bump");
  const t0 = performance.now();
  const step = (now) => {
    const k = Math.min(1, (now - t0) / 600);
    el.textContent = Math.round(from + (value - from) * (1 - (1 - k) ** 3));
    if (k < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

export function renderStatus() {
  let air = 0, ground = 0, watched = 0;
  for (const a of aircraft.values()) {
    a.on_ground ? ground++ : air++;
    if (isWatched(a)) watched++;
  }
  countTo($("stat-air"), air);
  countTo($("stat-ground"), ground);
  countTo($("stat-watched"), watched);
  $("flights-count").textContent = aircraft.size || "";

  $("live").className = `live${realtimeDown ? " down" : ""}`;
  const t = lastUpdate ? `Updated ${lastUpdate.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}` : "Loading…";
  $("live-text").textContent = area.mode !== "away" && realtimeDown ? `Connection lost, checking every minute · ${t}` : t;
  $("tagline").textContent = {
    home: "Planes over New York right now, updated every minute.",
    away: "Live planes around the middle of the map, updated every 20 seconds.",
    far: "Zoom in anywhere in the world to see its planes.",
  }[area.mode];
}

const ICON = (fill, heading) => airlinerSvg(fill, 16, heading);
export function flightRow(a, meta) {
  const watched = isWatched(a);
  const sub = [airlineName(a), typeName(a), !airlineName(a) && a.origin_country].filter(Boolean).join(" · ") || "Unknown plane";
  return `<li><button class="item${a.icao24 === selectedId ? " selected" : ""}" data-icao="${esc(a.icao24)}">
    <span class="ico${watched ? " watched" : a.on_ground ? " ground" : ""}">${ICON("currentColor", a.heading_deg)}</span>
    <span class="main"><span class="title">${esc(titleOf(a))}</span><span class="sub">${esc(sub)}</span></span>
    <span class="meta num">${meta ?? esc(fmtAlt(a))}</span>
  </button></li>`;
}
export function wireRows(list) {
  list.querySelectorAll("button[data-icao]").forEach((b) => b.onclick = () => select(b.dataset.icao, true));
}

export function renderFlights() {
  const q = $("q").value.trim().toLowerCase();
  const rows = [...aircraft.values()]
    .filter((a) => !q || [a.callsign, a.registration, a.icao24, a.origin_country, airlineName(a), typeName(a)]
      .some((v) => (v ?? "").toLowerCase().includes(q)))
    .sort((a, b) => (isWatched(b) - isWatched(a)) || (a.on_ground - b.on_ground) ||
      (!realCallsign(a) - !realCallsign(b)) || titleOf(a).localeCompare(titleOf(b)));
  const list = $("flights");
  const LIMIT = 150;
  list.innerHTML = rows.length
    ? rows.slice(0, LIMIT).map((a) => flightRow(a)).join("") +
      (rows.length > LIMIT ? `<li class="empty">Showing ${LIMIT} of ${rows.length}. Search to find the rest.</li>` : "")
    : `<li class="empty">${aircraft.size ? `Nothing matches “${esc(q)}”.` : lastUpdate ? "No planes in range right now." : "Loading flights…"}</li>`;
  wireRows(list);
}
$("q").addEventListener("input", renderFlights);

export async function select(icao24, fly = false) {
  setSelectedId(icao24);
  tip.remove();
  renderDetail();
  renderFlights();
  requestDraw();
  if (!icao24) return;

  setCollapsed(false);
  document.querySelector(".panel .scroll").scrollTo({ top: 0, behavior: reducedMotion ? "auto" : "smooth" });
  const a = aircraft.get(icao24);
  if (fly && a) map.easeTo({ center: [a.lon, a.lat], padding: padding(), duration: reducedMotion ? 0 : 500 });

  if (area.mode === "away") return;
  const since = new Date(Date.now() - 2 * 3600_000).toISOString();
  const { data } = await supabase.from("aircraft_positions").select("lat,lon")
    .eq("icao24", icao24).gte("observed_at", since).order("observed_at").limit(500);
  if (data?.length && selectedId === icao24) {
    const pts = data.map((p) => [p.lon, p.lat]);
    const cur = aircraft.get(icao24);
    if (cur) pts.push([cur.lon, cur.lat]);
    trails.set(icao24, pts);
    drawTrail();
  }
}
document.addEventListener("keydown", (e) => { if (e.key === "Escape" && selectedId) select(null); });

let cardShownFor = null;
function renderDetail() {
  const el = $("detail");
  const a = selectedId && aircraft.get(selectedId);
  if (!a) { el.hidden = true; el.innerHTML = ""; cardShownFor = null; return; }
  const code = airlineCode(a);
  const has = (kind, value) => watchRules.some((w) => w.kind === kind && w.value.toLowerCase() === value.toLowerCase());
  let actions = "";
  if (signedIn) {
    if (code && AIRLINES[code]) actions += has("callsign_prefix", code)
      ? `<button class="btn secondary" disabled>Watching ${esc(AIRLINES[code] ?? code)}</button>`
      : `<button class="btn secondary" data-watch="callsign_prefix" data-value="${esc(code)}">Watch all ${esc(AIRLINES[code] ?? code)}</button>`;
    actions += has("icao24", a.icao24)
      ? `<button class="btn secondary" disabled>Watching this plane</button>`
      : `<button class="btn secondary" data-watch="icao24" data-value="${esc(a.icao24)}">Watch this plane</button>`;
  } else {
    actions = `<button class="btn link" id="detail-signin">Sign in to add it to your watchlist</button>`;
  }
  const who = [airlineName(a), typeName(a)].filter(Boolean).join(" · ") || "Airline unknown";
  el.hidden = false;
  el.innerHTML = `<div class="card">
    <button class="close" id="detail-close" aria-label="Close">✕</button>
    <div class="callsign">${esc(titleOf(a))}${isWatched(a) ? `<span class="badge">On your list</span>` : ""}</div>
    <div class="airline">${esc(who)}</div>
    <p class="summary">${esc(summary(a))}</p>
    <dl class="facts num">
      <div><dt>Registered in</dt><dd>${esc(a.origin_country ?? "–")}</dd></div>
      <div><dt>Registration</dt><dd>${esc(a.registration ?? "–")}</dd></div>
      <div><dt>Altitude</dt><dd>${esc(fmtAlt(a))}</dd></div>
      <div><dt>Last heard</dt><dd>${esc(ago(a.observed_at))}</dd></div>
    </dl>
    <div class="actions">${actions}</div>
  </div>`;
  if (cardShownFor !== selectedId) { el.querySelector(".card").classList.add("card-in"); cardShownFor = selectedId; }
  $("detail-close").onclick = () => select(null);
  el.querySelectorAll("[data-watch]").forEach((b) => b.onclick = () => emit("watch:add", b.dataset.watch, b.dataset.value));
  if ($("detail-signin")) $("detail-signin").onclick = () => showTab("watch");
}
setInterval(renderDetail, 15_000);

on("render", () => { renderStatus(); renderFlights(); renderDetail(); });
on("deselect", () => select(null));
