import { $ } from "../core/dom.js";
import { style, dotsImage } from "./style.js";

export const phone = innerWidth <= 720;
export const collapsed = () => $("panel").classList.contains("collapsed");
export const padding = () => phone
  ? { top: 40, bottom: collapsed() ? 120 : innerHeight * 0.5 + 20, left: 20, right: 20 }
  : { top: 40, bottom: 40, left: collapsed() ? 40 : 420, right: 40 };
export const openedWithView = Boolean(location.hash);
export const map = new maplibregl.Map({
  container: "map", style, center: [-60, 35], zoom: 1.6,
  minZoom: 1, maxZoom: 12, hash: true,
  attributionControl: false, dragRotate: false, pitchWithRotate: false,
});
map.touchZoomRotate.disableRotation();

map.addControl(new maplibregl.NavigationControl({ showCompass: false }), "top-right");
map.addControl(new maplibregl.AttributionControl({
  compact: true,
  customAttribution: 'Terrain: Mapzen · Flights: <a href="https://adsb.fi">adsb.fi</a>, <a href="https://adsb.lol">adsb.lol</a>',
}), "bottom-right");

export const empty = { type: "FeatureCollection", features: [] };

// Resolves once the base map is up; each mode adds its own sources and layers after it.
export const mapLoaded = new Promise((resolve) => map.on("load", () => {
  document.querySelector(".maplibregl-ctrl-attrib")?.classList.remove("maplibregl-compact-show");
  const dots = dotsImage();
  map.addImage("dots", dots.image, { pixelRatio: dots.pixelRatio });
  resolve();
}));
