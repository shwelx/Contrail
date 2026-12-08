import { map, empty } from "../../map/map.js";
import { H } from "../../map/style.js";

// Each pad is a small upright rocket with a black edge; the next launch is bigger and ripples.
const PAD = "#ffffff";
const ROCKET_PATH = "M12 2c2.6 2 4 5 4 8.5V15l2 2.2V20l-3.4-1.5h-5.2L6 20v-2.8L8 15v-4.5C8 7 9.4 4 12 2zM10.6 19.5h2.8L12 22.5z";

function rocketImage() {
  const px = 2, size = 24;
  const c = document.createElement("canvas");
  c.width = c.height = size * px;
  const ctx = c.getContext("2d");
  ctx.scale(px, px);
  ctx.lineJoin = "round";
  const p = new Path2D(ROCKET_PATH);
  ctx.strokeStyle = "#000"; ctx.lineWidth = 2.5; ctx.stroke(p);
  ctx.fillStyle = PAD; ctx.fill(p);
  ctx.fillStyle = "#000"; ctx.beginPath(); ctx.arc(12, 9.8, 1.5, 0, Math.PI * 2); ctx.fill(); // window
  return { image: ctx.getImageData(0, 0, c.width, c.height), pixelRatio: px };
}
const LAYERS = ["rocket-pad-pulse", "rocket-pad-glow", "rocket-pad-ring", "rocket-pad-hover", "rocket-pad", "rocket-pad-label"];

// Call once the base map has loaded; starts hidden unless rockets mode is on.
export function addRocketLayers(visible) {
  const { image, pixelRatio } = rocketImage();
  map.addImage("pad-rocket", image, { pixelRatio });
  map.addSource("rocket-pads", { type: "geojson", data: empty });
  const size = (base, next, sel) => ["case", ["get", "selected"], sel, ["get", "next"], next, base];
  // ripples out from the next launch's pad; radius and opacity animated in map/lively.js
  map.addLayer({ id: "rocket-pad-pulse", type: "circle", source: "rocket-pads", filter: ["==", ["get", "next"], true],
    paint: { "circle-radius": 10, "circle-color": "transparent", "circle-stroke-color": PAD, "circle-stroke-width": 1, "circle-stroke-opacity": 0 } });
  // invisible: only the area that hover and click react to
  map.addLayer({ id: "rocket-pad-glow", type: "circle", source: "rocket-pads",
    paint: {
      "circle-color": PAD, "circle-opacity": 0,
      "circle-radius": ["interpolate", ["linear"], ["zoom"], 1, size(10, 18, 18), 6, size(22, 34, 34)],
    } });
  map.addLayer({ id: "rocket-pad-ring", type: "circle", source: "rocket-pads", filter: ["any", ["get", "next"], ["get", "selected"]],
    paint: {
      "circle-color": "transparent", "circle-stroke-color": PAD, "circle-stroke-width": ["case", ["get", "selected"], 1.5, 1], "circle-stroke-opacity": ["case", ["get", "selected"], 1, 0.6],
      "circle-radius": ["interpolate", ["linear"], ["zoom"], 1, 9, 6, 16],
    } });
  map.addLayer({ id: "rocket-pad-hover", type: "circle", source: "rocket-pads", filter: ["==", ["get", "id"], ""],
    paint: { "circle-radius": ["interpolate", ["linear"], ["zoom"], 1, 15, 6, 26], "circle-color": "rgba(255,255,255,0.08)", "circle-stroke-color": PAD, "circle-stroke-width": 1.5 } });
  map.addLayer({ id: "rocket-pad", type: "symbol", source: "rocket-pads",
    layout: {
      "icon-image": "pad-rocket", "icon-allow-overlap": true, "icon-ignore-placement": true,
      "icon-size": ["interpolate", ["linear"], ["zoom"], 1, size(0.8, 1.1, 1.15), 6, size(1.1, 1.45, 1.5)],
      "symbol-sort-key": ["case", ["get", "selected"], 2, ["get", "next"], 1, 0],
    } });
  map.addLayer({ id: "rocket-pad-label", type: "symbol", source: "rocket-pads", minzoom: 3,
    layout: {
      "text-field": ["get", "label"], "text-font": ["Noto Sans Bold"], "text-size": 11,
      "text-offset": [0, 1.6], "text-anchor": "top", "text-optional": true,
    },
    paint: { "text-color": H.label, "text-halo-color": H.halo, "text-halo-width": 1.5 } });
  setRocketLayersVisible(visible);
}

export function setRocketLayersVisible(on) {
  for (const id of LAYERS) if (map.getLayer(id)) map.setLayoutProperty(id, "visibility", on ? "visible" : "none");
}

export function setPads(features) {
  map.getSource("rocket-pads")?.setData({ type: "FeatureCollection", features });
}
