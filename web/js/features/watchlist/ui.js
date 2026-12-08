import { supabase } from "../../core/supabase.js";
import { $, esc, toast } from "../../core/dom.js";
import { on, emit } from "../../core/bus.js";
import { currentTab } from "../../ui/panel.js";
import { aircraft, isWatched } from "../planes/store.js";
import { select, flightRow, wireRows } from "../planes/ui.js";
import { AIRLINES, QUICK_PICKS, airlineName, typeName, titleOf } from "../planes/format.js";
import { watchRules, setWatchRules, rulesChanged, countryDB, loadCountries, flyToCountry } from "./rules.js";

const KINDS = {
  callsign_prefix: { label: "Airline", field: "Pick an airline" },
  icao24: { label: "One plane", field: "Pick a plane on the map" },
  country: { label: "Country", field: "Pick a country · planes over it light up" },
};

export function renderWatchForm() {
  $("panel-watch").innerHTML = `
    <div id="watch-form">
      <fieldset class="segmented" id="kind-picker">
        <legend class="sr-only">What to watch</legend>
        <span class="seg-thumb" aria-hidden="true"></span>
        ${Object.entries(KINDS).map(([k, v], i) => `
          <input type="radio" name="kind" id="kind-${k}" value="${k}"${i === 0 ? " checked" : ""} />
          <label for="kind-${k}">${v.label}</label>`).join("")}
      </fieldset>
      <div class="field" id="watch-label"></div>
      <ul class="pick-list" id="pick-list" role="listbox" aria-labelledby="watch-label"></ul>
    </div>
    <h2>Your watchlist</h2>
    <ul class="list" id="watch-list"></ul>
    <h2>In the air now</h2>
    <ul class="list" id="watched-now"></ul>`;
  const updateKind = () => {
    const kind = currentKind();
    $("kind-picker").style.setProperty("--seg-i", Object.keys(KINDS).indexOf(kind));
    $("watch-label").textContent = KINDS[kind].field;
    $("pick-list").scrollTop = 0;
    renderPickList();
  };
  document.querySelectorAll('input[name="kind"]').forEach((r) => r.onchange = updateKind);
  updateKind();
}
const currentKind = () => document.querySelector('input[name="kind"]:checked')?.value ?? "callsign_prefix";

function pickItems(kind) {
  if (kind === "callsign_prefix") {
    const opt = (code) => ({ value: code, tag: code, label: AIRLINES[code] });
    const rest = Object.keys(AIRLINES).filter((c) => !QUICK_PICKS.includes(c))
      .sort((a, b) => AIRLINES[a].localeCompare(AIRLINES[b]));
    return [{ head: "Popular" }, ...QUICK_PICKS.map(opt), ...groupByLetter(rest.map(opt))];
  }
  if (kind === "icao24") {
    const planes = [...aircraft.values()].sort((a, b) => titleOf(a).localeCompare(titleOf(b)));
    if (!planes.length) return [{ note: "No planes on the map here yet." }];
    return [{ head: `On the map · ${planes.length}` }, ...planes.map((a) => ({
      value: a.icao24, tag: titleOf(a),
      label: [airlineName(a), typeName(a)].filter(Boolean).join(" · ") || a.origin_country || "Unknown plane",
    }))];
  }
  if (!countryDB) return null;
  return groupByLetter([...countryDB.values()].map((c) => c.name).sort((a, b) => a.localeCompare(b))
    .map((name) => ({ value: name, label: name })));
}
function groupByLetter(items) {
  let letter = "";
  return items.flatMap((it) => {
    const first = (it.label ?? it.value)[0].toUpperCase();
    if (first === letter) return [it];
    letter = first;
    return [{ head: first }, it];
  });
}

function renderPickList() {
  const list = $("pick-list");
  if (!list) return;
  const kind = currentKind();
  const items = pickItems(kind);
  if (!items) {
    list.innerHTML = `<li class="cl-note">Loading countries…</li>`;
    loadCountries().then(renderPickList).catch(() => { list.innerHTML = `<li class="cl-note">Couldn't load the country list.</li>`; });
    return;
  }
  const watched = new Set(watchRules.filter((w) => w.kind === kind).map((w) => w.value.toLowerCase()));
  // The plane list follows the map, so this runs on every refresh: skip the
  // redraw when nothing in it changed, and keep the scroll position.
  const sig = `${kind}|${[...watched].join(",")}|${items.map((it) => it.head ?? it.note ?? `${it.value}${it.tag}${it.label}`).join("|")}`;
  if (list.dataset.sig === sig) return;
  list.dataset.sig = sig;
  const top = list.scrollTop;
  list.innerHTML = items.map((it) => {
    if (it.head) return `<li class="cl-letter" aria-hidden="true">${esc(it.head)}</li>`;
    if (it.note) return `<li class="cl-note">${esc(it.note)}</li>`;
    const on = watched.has(it.value.toLowerCase());
    return `<li><button type="button" class="cl-opt${on ? " on" : ""}" data-value="${esc(it.value)}" role="option" aria-selected="${on}"${on ? " disabled" : ""}>
      <span>${it.tag ? `<b>${esc(it.tag)}</b>` : ""}${esc(it.label ?? "")}</span><i>${on ? "Watching" : "+ Watch"}</i></button></li>`;
  }).join("");
  list.scrollTop = top;
  list.querySelectorAll("button[data-value]:not([disabled])").forEach((b) => b.onclick = async () => {
    const ok = await addRule(kind, b.dataset.value);
    if (ok && kind === "country") flyToCountry(b.dataset.value);
    if (ok && kind === "icao24") select(b.dataset.value, true);
  });
}

async function addRule(kind, raw) {
  let value = String(raw ?? "").trim();
  if (!value) return false;
  if (kind === "icao24") {
    value = value.toLowerCase();
    if (!aircraft.has(value)) { toast("That plane isn't on the map right now", "error"); return false; }
  }
  if (kind === "callsign_prefix") {
    value = value.toUpperCase();
    if (!AIRLINES[value]) { toast(`${value} isn't an airline we know`, "error"); return false; }
  }
  if (kind === "country") {
    const db = await loadCountries().catch(() => null);
    const c = db?.get(value.toLowerCase());
    if (!c) { toast(`${value} isn't a country we know`, "error"); return false; }
    value = c.name;
  }
  const label = kind === "callsign_prefix" ? (AIRLINES[value] ?? value) : value;

  if (watchRules.some((w) => w.kind === kind && w.value.toLowerCase() === value.toLowerCase())) { toast("Already on your watchlist"); return false; }

  // show it now, then swap in the row the insert returns
  const temp = { id: `pending-${Date.now()}`, kind, value, pending: true };
  setWatchRules([...watchRules, temp]);
  renderWatchlist();
  const { data, error } = await supabase.from("watchlist").insert({ kind, value }).select("id,kind,value").single();
  if (error) {
    setWatchRules(watchRules.filter((w) => w !== temp));
    renderWatchlist();
    toast(error.code === "23505" ? "Already on your watchlist" : error.message, error.code === "23505" ? "" : "error");
    return false;
  }
  setWatchRules(watchRules.map((w) => (w === temp ? data : w)));
  renderWatchlist();
  toast(`Added ${label} to your watchlist`);
  return true;
}

export async function loadWatchlist() {
  const { data, error } = await supabase.from("watchlist").select("id,kind,value").order("created_at");
  if (error) { toast(`Couldn't load your watchlist: ${error.message}`, "error"); return; }
  setWatchRules(data);
  renderWatchlist();
}

const removing = new Set();
const X_ICON = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>`;
function renderWatchlist() {
  const list = $("watch-list");
  if (list) {
    list.innerHTML = watchRules.length
      ? watchRules.map((w) => {
          const busy = w.pending || removing.has(w.id);
          return `<li class="rule">
          <span><span class="kind">${KINDS[w.kind].label}</span>${w.kind === "country"
            ? `<button type="button" class="rule-go" data-go="${esc(w.value)}" title="Show on the map">${esc(w.value)}</button>`
            : `<b class="rule-val">${esc(w.value)}</b>`}${
            w.kind === "callsign_prefix" && AIRLINES[w.value] ? `<span class="rule-sub">${esc(AIRLINES[w.value])}</span>` : ""}</span>
          <button class="x${busy ? " busy" : ""}" data-id="${esc(w.id)}" aria-label="Remove ${esc(w.value)}" title="Remove"${busy ? " disabled aria-busy=\"true\"" : ""}>${busy ? `<span class="spinner" aria-hidden="true"></span>` : X_ICON}</button></li>`;
        }).join("")
      : `<li class="empty">Nothing yet. Pick something above, or click any plane on the map.</li>`;
    list.querySelectorAll("button[data-id]:not([disabled])").forEach((b) => b.onclick = () => removeRule(b.dataset.id));
    list.querySelectorAll("button[data-go]").forEach((b) => b.onclick = () => loadCountries().then(() => flyToCountry(b.dataset.go)));
  }
  rulesChanged();
  renderPickList();
  emit("changed");
}

async function removeRule(id) {
  if (removing.has(id)) return;
  removing.add(id);
  renderWatchlist();
  const { error } = await supabase.from("watchlist").delete().eq("id", id);
  removing.delete(id);
  if (!error) setWatchRules(watchRules.filter((w) => w.id !== id));
  renderWatchlist();
  if (error) toast(error.message, "error");
}

function renderWatchedNow() {
  const list = $("watched-now");
  if (!list) return;
  const rows = [...aircraft.values()].filter(isWatched).sort((a, b) => titleOf(a).localeCompare(titleOf(b)));
  list.innerHTML = rows.length ? rows.map((a) => flightRow(a)).join("")
    : `<li class="empty">${watchRules.length ? "None of them are in view right now." : "Add something above and it shows up here when it's flying."}</li>`;
  wireRows(list);
}

on("render", () => {
  renderWatchedNow();
  if (currentTab === "watch" && $("pick-list") && currentKind() === "icao24") renderPickList();
});
// the plane card's watch buttons
on("watch:add", (kind, value) => addRule(kind, value));
