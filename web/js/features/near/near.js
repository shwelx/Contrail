import { supabase } from "../../core/supabase.js";
import { $, toast, reducedMotion } from "../../core/dom.js";
import { circle, distanceKm } from "../../core/geo.js";
import { map, empty, padding } from "../../map/map.js";
import { aircraft } from "../planes/store.js";
import { HOME, planesNear } from "../planes/data.js";
import { flightRow, wireRows } from "../planes/ui.js";

// the dashed search circle, drawn under the planes
export function addNearLayers() {
  map.addSource("near", { type: "geojson", data: empty });

  map.addLayer({ id: "near-fill", type: "fill", source: "near", paint: { "fill-color": "#ffffff", "fill-opacity": 0.04 } });
  map.addLayer({ id: "near-line", type: "line", source: "near", paint: { "line-color": "#ffffff", "line-opacity": 0.6, "line-width": 1, "line-dasharray": [3, 3] } });
}
export function setNearLayersVisible(on) {
  for (const id of ["near-fill", "near-line"]) if (map.getLayer(id)) map.setLayoutProperty(id, "visibility", on ? "visible" : "none");
}

$("radius").oninput = () => { $("radius-out").textContent = `${$("radius").value} km`; };
const nearLabel = "Use my location";

// In the recorded area the database does the search; elsewhere we fetch the area
// and measure distances here.
async function nearby(lat, lon, radius) {
  if (lat >= HOME.lamin && lat <= HOME.lamax && lon >= HOME.lomin && lon <= HOME.lomax) {
    return await supabase.rpc("aircraft_near", { p_lat: lat, p_lon: lon, p_radius_km: radius });
  }
  try {
    const planes = await planesNear(lat, lon);
    const data = planes.map((a) => ({ ...a, distance_km: distanceKm(lat, lon, a.lat, a.lon) }))
      .filter((a) => a.distance_km <= radius).sort((a, b) => a.distance_km - b.distance_km);
    return { data, error: null };
  } catch (err) {
    return { data: null, error: err };
  }
}

async function showNear(lat, lon) {
  const radius = Number($("radius").value);
  const { data, error } = await nearby(lat, lon, radius);
  $("near-btn").disabled = false;
  $("near-btn").textContent = "Search again";
  if (error) { toast(error.message, "error"); return; }

  const area = circle(lon, lat, radius);
  map.getSource("near")?.setData(area);
  const ring = area.geometry.coordinates[0];
  const lons = ring.map((p) => p[0]), lats = ring.map((p) => p[1]);
  map.fitBounds([[Math.min(...lons), Math.min(...lats)], [Math.max(...lons), Math.max(...lats)]],
    { padding: padding(), duration: reducedMotion ? 0 : 600 });

  $("near-title").hidden = !data.length;
  const list = $("near-list");
  list.innerHTML = data.length
    ? data.map((a) => flightRow(aircraft.get(a.icao24) ?? a, `${a.distance_km.toFixed(0)} km`)).join("")
    : `<li class="empty">No planes within ${radius} km right now. Try a bigger distance.</li>`;
  wireRows(list);
}

$("near-btn").onclick = () => {
  if (!navigator.geolocation) return toast("Your browser can't share its location.", "error");
  $("near-btn").disabled = true;
  $("near-btn").textContent = "Finding you…";
  navigator.geolocation.getCurrentPosition(
    ({ coords }) => showNear(coords.latitude, coords.longitude),
    (err) => {
      $("near-btn").disabled = false;
      $("near-btn").textContent = nearLabel;
      toast(err.code === 1 ? "Location is blocked. Allow it in your browser's address bar, then try again." : err.message, "error");
    });
};
