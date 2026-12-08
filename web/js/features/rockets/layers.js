import { map, empty } from "../../map/map.js";
import { H } from "../../map/style.js";

// White dots with a soft white halo: bigger and rounder than planes, so they never look alike.
const PAD = "#ffffff";
const LAYERS = ["rocket-pad-pulse", "rocket-pad-glow", "rocket-pad-ring", "rocket-pad-hover", "rocket-pad", "rocket-pad-label"];

// Call once the base map has loaded; starts hidden unless rockets mode is on.
export function addRocketLayers(visible) {
  map.addSource("rocket-pads", { type: "geojson", data: empty });
  const size = (base, next, sel) => ["case", ["get", "selected"], sel, ["get", "next"], next, base];
  // ripples out from the next launch's pad; radius and opacity animated in map/lively.js
  map.addLayer({ id: "rocket-pad-pulse", type: "circle", source: "rocket-pads", filter: ["==", ["get", "next"], true],
    paint: { "circle-radius": 10, "circle-color": "transparent", "circle-stroke-color": PAD, "circle-stroke-width": 1, "circle-stroke-opacity": 0 } });
  map.addLayer({ id: "rocket-pad-glow", type: "circle", source: "rocket-pads",
    paint: {
      "circle-color": PAD, "circle-blur": 1, "circle-opacity": 0.22,
      "circle-radius": ["interpolate", ["linear"], ["zoom"], 1, size(10, 18, 18), 6, size(22, 34, 34)],
    } });
  map.addLayer({ id: "rocket-pad-ring", type: "circle", source: "rocket-pads", filter: ["any", ["get", "next"], ["get", "selected"]],
    paint: {
      "circle-color": "transparent", "circle-stroke-color": PAD, "circle-stroke-width": ["case", ["get", "selected"], 1.5, 1], "circle-stroke-opacity": ["case", ["get", "selected"], 1, 0.6],
      "circle-radius": ["interpolate", ["linear"], ["zoom"], 1, 9, 6, 16],
    } });
  map.addLayer({ id: "rocket-pad-hover", type: "circle", source: "rocket-pads", filter: ["==", ["get", "id"], ""],
    paint: { "circle-radius": ["interpolate", ["linear"], ["zoom"], 1, 15, 6, 26], "circle-color": "rgba(255,255,255,0.08)", "circle-stroke-color": PAD, "circle-stroke-width": 1.5 } });
  map.addLayer({ id: "rocket-pad", type: "circle", source: "rocket-pads",
    paint: {
      "circle-color": PAD,
      "circle-stroke-color": "#000", "circle-stroke-width": 1,
      "circle-radius": ["interpolate", ["linear"], ["zoom"], 1, size(3.5, 5, 5), 6, size(6, 8, 8)],
    } });
  map.addLayer({ id: "rocket-pad-label", type: "symbol", source: "rocket-pads", minzoom: 3,
    layout: {
      "text-field": ["get", "label"], "text-font": ["Noto Sans Bold"], "text-size": 11,
      "text-offset": [0, 1.3], "text-anchor": "top", "text-optional": true,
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
