import { $, esc, reducedMotion } from "../core/dom.js";
import { map, padding } from "../map/map.js";

// Cities: a few one-tap picks, plus search as you type (Photon, built on OpenStreetMap).
const POPULAR = [
  ["New York", -74.0, 40.71], ["London", -0.13, 51.51], ["Paris", 2.35, 48.86], ["Dubai", 55.27, 25.20],
  ["Istanbul", 28.98, 41.01], ["Tokyo", 139.69, 35.69], ["Los Angeles", -118.24, 34.05], ["Tbilisi", 44.79, 41.72],
];
let cityResults = [];
let cityActive = -1;
let citySearching = false;
let cityFailed = false;
let cityAbort = null;
let cityTimer = null;

function goToCity(name, lon, lat) {
  $("city").value = name;
  syncSearchButtons();
  closeCities();
  $("city").blur();
  map.flyTo({ center: [lon, lat], zoom: 8, padding: padding(), duration: reducedMotion ? 0 : 1800, essential: true });
}
function openCities() { $("city-pop").hidden = false; $("city").setAttribute("aria-expanded", "true"); }
function closeCities() { $("city-pop").hidden = true; $("city").setAttribute("aria-expanded", "false"); cityActive = -1; }

const PIN = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 21s-7-6.1-7-11.5a7 7 0 0 1 14 0C19 14.9 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/></svg>';
function highlight(name, q) {
  const i = name.toLowerCase().indexOf(q.toLowerCase());
  if (i < 0 || !q) return esc(name);
  return esc(name.slice(0, i)) + `<mark>${esc(name.slice(i, i + q.length))}</mark>` + esc(name.slice(i + q.length));
}
function syncSearchButtons() {
  const has = $("city").value.length > 0;
  $("city-clear").hidden = !has;
  $("city-key").hidden = has;
}
function renderCities() {
  const q = $("city").value.trim();
  const typing = q.length >= 2;
  syncSearchButtons();
  $("city-label").textContent = typing ? "Cities" : "Popular";
  $("city-chips").innerHTML = typing ? "" : POPULAR.map(([n], i) => `<button type="button" class="chip" data-i="${i}">${n}</button>`).join("");
  $("city-chips").querySelectorAll("[data-i]").forEach((b) => b.onmousedown = (e) => {
    e.preventDefault();
    const [n, lon, lat] = POPULAR[b.dataset.i];
    goToCity(n, lon, lat);
  });
  const list = $("city-results");
  list.innerHTML = !typing ? ""
    : cityResults.length
      ? cityResults.map((c, i) => `<li role="option" data-i="${i}" aria-selected="${i === cityActive}"><i class="pin">${PIN}</i><b>${highlight(c.name, q)}</b><span>${esc(c.where)}</span></li>`).join("")
      : `<li class="muted">${citySearching ? "Searching…" : cityFailed ? "Search unavailable, try again" : "No cities found"}</li>`;
  list.querySelectorAll("li[data-i]").forEach((li) => li.onmousedown = (e) => {
    e.preventDefault();
    const c = cityResults[li.dataset.i];
    goToCity(c.name, c.lon, c.lat);
  });
}

$("city").addEventListener("input", () => {
  const q = $("city").value.trim();
  openCities();
  clearTimeout(cityTimer);
  cityAbort?.abort();
  cityResults = [];
  cityActive = -1;
  cityFailed = false;
  citySearching = q.length >= 2;
  renderCities();
  if (!citySearching) return;
  cityAbort = new AbortController();
  const { signal } = cityAbort;
  cityTimer = setTimeout(async () => {
    try {
      const url = `https://photon.komoot.io/api/?q=${encodeURIComponent(q)}&limit=8&lang=en&osm_tag=place:city&osm_tag=place:town`;
      // give up after 6 s so a slow or down server can't leave "Searching…" up forever
      const res = await fetch(url, { signal: AbortSignal.any([signal, AbortSignal.timeout(6000)]), referrerPolicy: "no-referrer" });
      if (!res.ok) throw new Error(`photon ${res.status}`);
      const { features } = await res.json();
      const seen = new Set();
      cityResults = (Array.isArray(features) ? features : []).map((f) => ({
        name: String(f?.properties?.name ?? ""),
        where: [f?.properties?.state, f?.properties?.country].filter(Boolean).join(", "),
        lon: Number(f?.geometry?.coordinates?.[0]), lat: Number(f?.geometry?.coordinates?.[1]),
      })).filter((c) => {
        // outside data: keep only well-formed places, once each
        if (!c.name || !Number.isFinite(c.lon) || !Number.isFinite(c.lat) || Math.abs(c.lat) > 90 || Math.abs(c.lon) > 180) return false;
        const k = `${c.name}|${c.where}`;
        return !seen.has(k) && seen.add(k);
      }).slice(0, 6);
    } catch (err) {
      if (err.name === "AbortError") return; // a newer search replaced this one
      cityFailed = true;
    }
    citySearching = false;
    renderCities();
  }, 250);
});
$("city").addEventListener("focus", () => { $("city").select(); openCities(); renderCities(); });
$("city").addEventListener("blur", () => setTimeout(closeCities, 100));
$("city-clear").addEventListener("mousedown", (e) => {
  e.preventDefault();
  $("city").value = "";
  $("city").dispatchEvent(new Event("input"));
  $("city").focus();
});
// "/" focuses the search bar
document.addEventListener("keydown", (e) => {
  if (e.key !== "/" || e.metaKey || e.ctrlKey || /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName)) return;
  e.preventDefault();
  $("city").focus();
});
$("city").addEventListener("keydown", (e) => {
  if (e.key === "Escape") { closeCities(); $("city").blur(); setTimeout(syncSearchButtons); return; }
  if (!cityResults.length) return;
  if (e.key === "ArrowDown" || e.key === "ArrowUp") {
    e.preventDefault();
    cityActive = (cityActive + (e.key === "ArrowDown" ? 1 : -1) + cityResults.length) % cityResults.length;
    $("city-results").querySelectorAll("li[data-i]").forEach((li) => li.setAttribute("aria-selected", String(Number(li.dataset.i) === cityActive)));
  } else if (e.key === "Enter") {
    const c = cityResults[Math.max(cityActive, 0)];
    goToCity(c.name, c.lon, c.lat);
  }
});
