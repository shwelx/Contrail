import { esc, reducedMotion } from "../core/dom.js";
import { loadLaunches, cachedLaunches } from "../features/rockets/data.js";
import { startContrails } from "./contrails.js";
import { startStars } from "../map/stars.js";

const $ = (id) => document.getElementById(id);

startContrails($("sky"), { still: reducedMotion });
startStars($("galaxy"), { still: reducedMotion });

// nav turns solid once you leave the top; the hero drifts up and fades as you scroll
const hero = $("top");
function onScroll() {
  $("nav").classList.toggle("solid", scrollY > 24);
  if (!reducedMotion) hero.style.setProperty("--p", Math.min(1, scrollY / innerHeight).toFixed(3));
  lightWords();
}
addEventListener("scroll", onScroll, { passive: true });

// reveal blocks as they enter the screen
const reveal = new IntersectionObserver((entries) => {
  for (const e of entries) if (e.isIntersecting) { e.target.classList.add("in"); reveal.unobserve(e.target); }
}, { rootMargin: "0px 0px -12% 0px" });
document.querySelectorAll("[data-reveal]").forEach((el) => reveal.observe(el));

// the planes statement lights up word by word while it crosses the middle of the screen
const statement = $("statement");
statement.innerHTML = statement.textContent.trim().split(/\s+/).map((w) => `<span class="w">${esc(w)}</span> `).join("");
const words = [...statement.querySelectorAll(".w")];
function lightWords() {
  const r = statement.getBoundingClientRect();
  const start = innerHeight * 0.85, end = innerHeight * 0.35; // top of the text moving between these lines
  const p = reducedMotion ? 1 : Math.min(1, Math.max(0, (start - r.top) / (start - end + r.height * 0.6)));
  const lit = Math.round(p * words.length);
  words.forEach((w, i) => w.classList.toggle("on", i < lit));
}
onScroll();

// numbers count up the first time they come into view
function countUp(el, to) {
  const show = (n) => { el.textContent = Math.round(n).toLocaleString("en-US"); };
  if (reducedMotion) return show(to);
  const io = new IntersectionObserver(([e]) => {
    if (!e.isIntersecting) return;
    io.disconnect();
    const t0 = performance.now(), ms = 1400;
    const tick = (now) => {
      const k = Math.min(1, (now - t0) / ms);
      show(to * (1 - Math.pow(1 - k, 4)));
      if (k < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
  io.observe(el);
}

// planes in the air over New York, from the same table the map reads
(async () => {
  try {
    const { supabase } = await import("../core/supabase.js");
    const { data, error } = await supabase.from("live_aircraft").select("on_ground");
    if (error || !Array.isArray(data)) throw error;
    countUp($("n-air"), data.filter((r) => !r.on_ground).length);
  } catch { $("n-air").textContent = "—"; }
})();

// rockets: the next launches with live countdowns
const EXACT = new Set(["", "SEC", "MIN", "HR"]); // dates precise enough to count down to
const pad = (n) => String(n).padStart(2, "0");
function tMinus(ms) {
  if (ms <= 0) return "Launching";
  const s = Math.floor(ms / 1000), d = Math.floor(s / 86400);
  return `T− ${d ? `${d}d ` : ""}${pad(Math.floor(s / 3600) % 24)}:${pad(Math.floor(s / 60) % 60)}:${pad(s % 60)}`;
}
// "Unknown Payload" says nothing, so fall back to the rocket's name
const title = (l) => (l.mission && !/^unknown/i.test(l.mission) ? l.mission : l.rocket || l.name.split(" | ")[0] || l.name);
const roughDate = (l) => new Date(l.net).toLocaleDateString("en-US", { month: "short", year: "numeric" });

let upcoming = [];
function renderLaunches() {
  const now = Date.now();
  const next = upcoming.filter((l) => Date.parse(l.net) > now - 3600_000).slice(0, 4);
  $("launches").innerHTML = next.length
    ? next.map((l) => `<li class="launch">
        <div><span class="name">${esc(title(l))}</span><span class="rocket">${esc([title(l) === l.rocket ? "" : l.rocket, l.provider].filter(Boolean).join(" · "))}</span></div>
        <span class="where">${esc(l.location)}</span>
        <span class="count num" data-net="${esc(l.net)}" data-exact="${EXACT.has(l.precision)}">${EXACT.has(l.precision) ? tMinus(Date.parse(l.net) - now) : `NET ${esc(roughDate(l))}`}</span>
      </li>`).join("")
    : `<li class="launch muted">No launches scheduled right now.</li>`;

  const week = upcoming.filter((l) => { const t = Date.parse(l.net) - now; return t > 0 && t < 7 * 86400_000; }).length;
  countUp($("n-week"), week);
  const first = next.find((l) => EXACT.has(l.precision) && Date.parse(l.net) > now);
  firstNet = first ? Date.parse(first.net) : 0;
  $("n-next-name").textContent = first ? `Until ${title(first)} lifts off` : "Until the next launch";
}
let firstNet = 0;
setInterval(() => {
  const now = Date.now();
  document.querySelectorAll('.launch .count[data-exact="true"]').forEach((el) => { el.textContent = tMinus(Date.parse(el.dataset.net) - now); });
  if (firstNet) $("n-next").textContent = tMinus(firstNet - now);
}, 1000);

(async () => {
  const cached = cachedLaunches();
  if (cached?.upcoming) { upcoming = cached.upcoming; renderLaunches(); }
  try {
    const data = await loadLaunches(); // shares the map's 15-minute cache, so it rarely calls the API
    upcoming = data.upcoming; renderLaunches();
  } catch {
    if (!upcoming.length) $("launches").innerHTML = `<li class="launch muted">The launch schedule isn't available right now.</li>`;
  }
})();
