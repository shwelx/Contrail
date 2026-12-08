import { $, replay } from "../core/dom.js";
import { units, setUnitValue } from "../core/format.js";
import { on, emit } from "../core/bus.js";
import { setMode } from "../core/modes.js";
import { collapsed, phone } from "../map/map.js";

const TABS = ["flights", "watch", "near"];
export let currentTab = "flights";
function moveInk() {
  const tab = $(`tab-${currentTab}`);
  const pad = parseFloat(getComputedStyle(tab).paddingLeft) || 0;
  const w = tab.offsetWidth - 2 * pad; // the label, without the button's padding
  $("tab-ink").style.width = `${w}px`;
  $("tab-ink").style.transform = `translateX(${tab.offsetLeft + (tab.offsetWidth - w) / 2}px)`;
}
export function showTab(name) {
  const from = TABS.indexOf(currentTab), to = TABS.indexOf(name);
  currentTab = name;
  for (const t of TABS) {
    $(`tab-${t}`).setAttribute("aria-selected", String(t === name));
    $(`panel-${t}`).hidden = t !== name;
  }
  if (to !== from) replay($(`panel-${name}`), to > from ? "enter-right" : "enter-left", "stagger");
  moveInk();
  setCollapsed(false);
}
moveInk();
addEventListener("resize", moveInk);
// the flight count fills in after load and changes the tab's width
if (window.ResizeObserver) { const ro = new ResizeObserver(moveInk); TABS.forEach((t) => ro.observe($(`tab-${t}`))); }
document.fonts?.ready.then(moveInk);
TABS.forEach((t) => $(`tab-${t}`).onclick = () => showTab(t));
function setUnits(u) {
  setUnitValue(u);
  $("units").dataset.u = u;
  $("units").querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.u === u)));
  emit("changed");
}
$("units").querySelectorAll("button").forEach((b) => b.onclick = () => setUnits(b.dataset.u));
setUnits(units);

// collapsed, the panel keeps its header down to the current mode's status line
function measureCollapsed() {
  const live = document.querySelector(".head .live:not([hidden])");
  if (!live) return;
  $("panel").style.setProperty("--collapsed-h", `${live.offsetTop + live.offsetHeight + 20}px`);
}
measureCollapsed();
addEventListener("resize", measureCollapsed);
document.fonts?.ready.then(measureCollapsed);

export function setCollapsed(on) {
  $("panel").classList.toggle("collapsed", on);
  $("collapse").setAttribute("aria-expanded", String(!on));
  $("collapse").setAttribute("aria-label", on ? "Show the panel" : "Hide the panel");
  try { localStorage.setItem("panel-collapsed", on ? "1" : ""); } catch { /* private mode */ }
}
$("grab").onclick = () => setCollapsed(!collapsed());
$("collapse").onclick = () => setCollapsed(!collapsed());
try { if (!phone && localStorage.getItem("panel-collapsed")) setCollapsed(true); } catch { /* private mode */ }

// the planes / rockets switch
$("modes").querySelectorAll("button").forEach((b) => b.onclick = () => setMode(b.dataset.m));
on("mode", (id) => {
  $("modes").dataset.m = id;
  $("modes").querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.m === id)));
  measureCollapsed();
  try { localStorage.setItem("mode", id); } catch { /* private mode */ }
});
