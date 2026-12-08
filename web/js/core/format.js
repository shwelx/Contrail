export let units = "ft";
try { units = localStorage.getItem("units") === "km" ? "km" : "ft"; } catch { /* private mode */ }
export function setUnitValue(u) {
  units = u;
  try { localStorage.setItem("units", u); } catch { /* private mode */ }
}
export const altText = (m) => units === "km"
  ? `${(m / 1000).toFixed(1)} km`
  : `${(Math.round(m * 3.28084 / 100) * 100).toLocaleString()} ft`;

export function ago(iso) {
  const s = Math.max(0, Math.round((Date.now() - new Date(iso)) / 1000));
  return s < 60 ? `${s} sec ago` : `${Math.round(s / 60)} min ago`;
}
