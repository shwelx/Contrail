// Launches from Launch Library 2 (The Space Devs). Without a key it allows
// 15 requests an hour, so results are kept in localStorage for 15 minutes.
const API = "https://ll.thespacedevs.com/2.3.0/launches";
const CACHE_KEY = "rockets-v2"; // v2 adds pad coordinates
const FRESH_MS = 15 * 60_000;

const str = (v) => (typeof v === "string" ? v : "");

// outside data: keep only the fields we show, as plain strings
function slim(r) {
  if (!r || typeof r.id !== "string") return null;
  const m = r.mission ?? {};
  const pad = r.pad ?? {};
  const video = (Array.isArray(m.vid_urls) ? m.vid_urls : []).map((v) => str(v?.url)).find((u) => u.startsWith("https://"));
  return {
    id: r.id,
    name: str(r.name),
    net: str(r.net),
    windowStart: str(r.window_start),
    windowEnd: str(r.window_end),
    precision: str(r.net_precision?.abbrev),
    status: str(r.status?.abbrev),
    statusName: str(r.status?.name),
    rocket: str(r.rocket?.configuration?.full_name) || str(r.rocket?.configuration?.name),
    provider: str(r.launch_service_provider?.name),
    mission: str(m.name),
    missionType: str(m.type),
    description: str(m.description),
    orbit: str(m.orbit?.name),
    pad: str(pad.name),
    location: str(pad.location?.name),
    lat: Number.isFinite(Number(pad.latitude)) && Math.abs(pad.latitude) <= 90 ? Number(pad.latitude) : null,
    lon: Number.isFinite(Number(pad.longitude)) && Math.abs(pad.longitude) <= 180 ? Number(pad.longitude) : null,
    failReason: str(r.failreason),
    webcastLive: r.webcast_live === true,
    video: video ?? "",
  };
}

async function fetchList(which, limit) {
  const res = await fetch(`${API}/${which}/?limit=${limit}&mode=normal`, { referrerPolicy: "no-referrer" });
  if (res.status === 429) throw new Error("Too many requests to the launch service, try again later");
  if (!res.ok) throw new Error(`Launch service answered ${res.status}`);
  const body = await res.json();
  return (Array.isArray(body?.results) ? body.results : []).map(slim).filter(Boolean);
}

export function cachedLaunches() {
  try { return JSON.parse(localStorage.getItem(CACHE_KEY)); } catch { return null; }
}

export async function loadLaunches() {
  const cached = cachedLaunches();
  if (cached && Date.now() - cached.at < FRESH_MS) return cached;
  const [upcoming, recent] = await Promise.all([fetchList("upcoming", 25), fetchList("previous", 10)]);
  const data = { at: Date.now(), upcoming, recent };
  try { localStorage.setItem(CACHE_KEY, JSON.stringify(data)); } catch { /* private mode or full */ }
  return data;
}
