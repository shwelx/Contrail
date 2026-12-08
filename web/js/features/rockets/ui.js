import { $, esc, reducedMotion } from "../../core/dom.js";
import { currentMode } from "../../core/modes.js";
import { map, padding } from "../../map/map.js";
import { setCollapsed } from "../../ui/panel.js";
import { cachedLaunches, loadLaunches } from "./data.js";
import { setPads } from "./layers.js";

let data = cachedLaunches();
let error = null;
let selectedId = null;

const ROCKET = (fill) => `<svg width="14" height="14" viewBox="0 0 24 24" fill="${fill}" aria-hidden="true"><path d="M12 2c2.6 2 4 5 4 8.5V15l2 2.2V20l-3.4-1.5h-5.2L6 20v-2.8L8 15v-4.5C8 7 9.4 4 12 2zm0 6.2a1.6 1.6 0 1 0 0 3.2 1.6 1.6 0 0 0 0-3.2zM10.6 19.5h2.8L12 22.5z"/></svg>`;

// Launch times come with a precision, from the minute to just the year.
const EXACT = new Set(["SEC", "MIN", "HR", ""]);
const exact = (l) => EXACT.has(l.precision);
function when(l) {
  const d = new Date(l.net);
  if (Number.isNaN(d.getTime())) return "Date unknown";
  const year = d.getUTCFullYear();
  const p = l.precision;
  if (p === "Y" || p === "FY") return `Some time in ${year}`;
  if (/^(Q[1-4]|H[12])$/.test(p)) return `${p} ${year}`;
  if (p === "M") return d.toLocaleDateString([], { month: "long", year: "numeric", timeZone: "UTC" });
  if (p === "W") return `Week of ${d.toLocaleDateString([], { day: "numeric", month: "short", timeZone: "UTC" })}`;
  if (p === "DAY") return d.toLocaleDateString([], { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
  const t = d.toLocaleString([], { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
  return p === "HR" ? `About ${t}` : t;
}
function countdown(l, clock = false) {
  if (!exact(l)) return "";
  const s = Math.round((Date.parse(l.net) - Date.now()) / 1000);
  if (s <= 0) return s > -3 * 3600 ? "Launch time reached" : "";
  const d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60);
  if (clock) return `T− ${d ? `${d} d ` : ""}${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
  return d ? `in ${d} d ${h} h` : h ? `in ${h} h ${m} min` : `in ${m} min`;
}
function since(iso) {
  const h = (Date.now() - Date.parse(iso)) / 3600_000;
  if (!Number.isFinite(h)) return "";
  return h < 1 ? "Just now" : h < 48 ? `${Math.round(h)} h ago` : `${Math.round(h / 24)} days ago`;
}
const tone = (status) => ({ Go: "good", Success: "good", "In Flight": "good", Failure: "bad", "Partial Failure": "bad", Hold: "bad" })[status] ?? "";
// names read "Rocket | Payload"; the rocket is already on the line below
const title = (l) => l.mission || l.name.split(" | ")[1] || l.name;

function row(l, meta) {
  return `<li><button class="item${l.id === selectedId ? " selected" : ""}" data-launch="${esc(l.id)}">
    <span class="ico rocket">${ROCKET("currentColor")}</span>
    <span class="main"><span class="title">${esc(title(l))}</span><span class="sub">${esc([l.rocket, l.provider].filter(Boolean).join(" · ") || "Rocket unknown")}</span></span>
    <span class="meta">${meta}</span>
  </button></li>`;
}

function renderStatus() {
  $("rocket-live").className = `live${error ? " down" : ""}`;
  const t = data ? `Updated ${new Date(data.at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}` : "Loading…";
  $("rocket-live-text").textContent = error ? `${error}${data ? ` · showing the list from ${t.replace("Updated ", "")}` : ""}` : t;
}

function renderLists() {
  const empty = (text) => `<li class="empty">${text}</li>`;
  const next = data?.upcoming ?? [];
  $("rockets-next").innerHTML = next.length
    ? next.map((l) => row(l, `${esc(countdown(l) || when(l))}<span class="st ${tone(l.status)}">${esc(l.status || "?")}</span>`)).join("")
    : empty(data ? "No upcoming launches listed." : error ? "Couldn't load launches." : "Loading launches…");
  const recent = data?.recent ?? [];
  $("rockets-recent").innerHTML = recent.length
    ? recent.map((l) => row(l, `${esc(since(l.net))}<span class="st ${tone(l.status)}">${esc(l.status || "?")}</span>`)).join("")
    : empty(data ? "Nothing in the last few days." : "…");
  document.querySelectorAll("#rockets-next [data-launch], #rockets-recent [data-launch]")
    .forEach((b) => b.onclick = () => select(b.dataset.launch, true));
}

let cardShownFor = null;
function renderDetail() {
  const el = $("rocket-detail");
  const l = selectedId && [...(data?.upcoming ?? []), ...(data?.recent ?? [])].find((x) => x.id === selectedId);
  if (!l) { el.hidden = true; el.innerHTML = ""; cardShownFor = null; return; }
  const upcoming = data.upcoming.includes(l);
  const clock = upcoming ? countdown(l, true) : "";
  const summary = upcoming
    ? `${l.statusName || "Status unknown"}.`
    : `${l.statusName || l.status}${l.failReason ? `: ${l.failReason}` : "."}`;
  const window = l.windowStart && l.windowEnd && l.windowStart !== l.windowEnd && exact(l)
    ? `${new Date(l.windowStart).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}–${new Date(l.windowEnd).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`
    : "";
  const fact = (dt, dd) => dd ? `<div><dt>${dt}</dt><dd>${esc(dd)}</dd></div>` : "";
  const desc = l.description.length > 320 ? `${l.description.slice(0, 317)}…` : l.description;
  el.hidden = false;
  el.innerHTML = `<div class="card">
    <button class="close" id="rocket-close" aria-label="Close">✕</button>
    <div class="callsign rocket-title">${esc(title(l))}</div>
    <div class="airline">${esc([l.rocket, l.provider].filter(Boolean).join(" · ") || "Rocket unknown")}</div>
    ${clock ? `<div class="t-minus num" id="t-minus">${esc(clock)}</div>` : ""}
    <p class="summary">${esc(summary)}</p>
    <dl class="facts">
      ${fact(upcoming ? "Launch" : "Launched", upcoming ? when(l) : new Date(l.net).toLocaleString([], { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }))}
      ${fact("Window", window)}
      ${fact("Pad", l.pad)}
      ${fact("Site", l.location)}
      ${fact("Orbit", l.orbit && l.orbit !== "Unknown" ? l.orbit : "")}
      ${fact("Mission", l.missionType)}
    </dl>
    ${desc ? `<p class="rocket-desc">${esc(desc)}</p>` : ""}
    ${l.video ? `<div class="actions"><a class="btn secondary" href="${esc(l.video)}" target="_blank" rel="noopener noreferrer">${l.webcastLive ? "Watch live" : "Watch"}</a></div>` : ""}
  </div>`;
  if (cardShownFor !== selectedId) { el.querySelector(".card").classList.add("card-in"); cardShownFor = selectedId; }
  $("rocket-close").onclick = () => select(null);
}

const allLaunches = () => [...(data?.upcoming ?? []), ...(data?.recent ?? [])];
const hasPad = (l) => l.lat != null && l.lon != null;

// one marker per pad with an upcoming launch, plus the selected launch's pad
function renderPads() {
  const pads = new Map();
  const next = data?.upcoming.find(hasPad);
  for (const l of data?.upcoming ?? []) {
    if (!hasPad(l)) continue;
    const key = `${l.lat},${l.lon}`;
    const pad = pads.get(key);
    if (pad) { pad.count++; continue; }
    pads.set(key, { l, count: 1 });
  }
  const sel = selectedId && allLaunches().find((x) => x.id === selectedId);
  if (sel && hasPad(sel) && !pads.has(`${sel.lat},${sel.lon}`)) pads.set(`${sel.lat},${sel.lon}`, { l: sel, count: 0 });
  setPads([...pads.values()].map(({ l, count }) => ({
    type: "Feature",
    geometry: { type: "Point", coordinates: [l.lon, l.lat] },
    properties: {
      id: l.id, count, label: (l.location || l.pad).split(",")[0],
      next: l === next, selected: Boolean(sel && sel.lat === l.lat && sel.lon === l.lon),
    },
  })));
}

function select(id, fly = false) {
  selectedId = id;
  tip.remove();
  renderDetail();
  renderLists();
  renderPads();
  if (!id) return;
  setCollapsed(false);
  document.querySelector(".panel .scroll").scrollTo({ top: 0, behavior: reducedMotion ? "auto" : "smooth" });
  const l = allLaunches().find((x) => x.id === id);
  if (fly && l && hasPad(l)) map.flyTo({ center: [l.lon, l.lat], zoom: Math.max(map.getZoom(), 5), padding: padding(), duration: reducedMotion ? 0 : 1600, essential: true });
}

// hover and click on pads; call once the pad layers exist
const tip = new maplibregl.Popup({ closeButton: false, closeOnClick: false, offset: 14, className: "plane-tip" });
export function wireRocketMap() {
  map.on("mousemove", "rocket-pad-glow", (e) => {
    const f = e.features[0];
    const l = allLaunches().find((x) => x.id === f.properties.id);
    if (!l) return;
    map.getCanvas().style.cursor = "pointer";
    const more = f.properties.count > 1 ? ` · ${f.properties.count} launches here` : "";
    tip.setLngLat(f.geometry.coordinates).setHTML(`${esc(title(l))}<span>${esc((countdown(l) || when(l)) + more)}</span>`).addTo(map);
  });
  map.on("mouseleave", "rocket-pad-glow", () => { map.getCanvas().style.cursor = ""; tip.remove(); });
  map.on("click", (e) => {
    if (currentMode !== "rockets") return;
    const box = [[e.point.x - 10, e.point.y - 10], [e.point.x + 10, e.point.y + 10]];
    const hit = map.queryRenderedFeatures(box, { layers: ["rocket-pad-glow"] })[0];
    select(hit ? hit.properties.id : null);
  });
  renderPads();
}

function render() { renderStatus(); renderLists(); renderDetail(); renderPads(); }

async function refresh() {
  try {
    data = await loadLaunches();
    error = null;
  } catch (err) {
    data = data ?? cachedLaunches();
    error = err.message || "Couldn't load launches";
  }
  if (currentMode === "rockets") render();
}

// countdowns tick while rockets mode is on; the data refreshes when it goes stale
let timers = [];
export function startRockets() {
  render();
  refresh();
  timers = [
    setInterval(() => { const t = $("t-minus"); const l = selectedId && data?.upcoming.find((x) => x.id === selectedId); if (t && l) t.textContent = countdown(l, true); }, 1000),
    setInterval(renderLists, 30_000),
    setInterval(() => { if (!document.hidden) refresh(); }, 5 * 60_000),
  ];
}
export function stopRockets() {
  timers.forEach(clearInterval);
  timers = [];
  select(null);
}

document.addEventListener("keydown", (e) => { if (e.key === "Escape" && selectedId && currentMode === "rockets") select(null); });
