import { map, empty } from "../../map/map.js";
import { H } from "../../map/style.js";

// Amber, so pads stand out on the blue map and never look like planes.
const PAD = "#ffb347", GLOW = "#ff8a3d";
const LAYERS = ["rocket-pad-glow", "rocket-pad-ring", "rocket-pad", "rocket-pad-label"];

// Call once the base map has loaded; starts hidden unless rockets mode is on.
export function addRocketLayers(visible) {
  map.addSource("rocket-pads", { type: "geojson", data: empty });
  const size = (base, next, sel) => ["case", ["get", "selected"], sel, ["get", "next"], next, base];
  map.addLayer({ id: "rocket-pad-glow", type: "circle", source: "rocket-pads",
    paint: {
      "circle-color": GLOW, "circle-blur": 1, "circle-opacity": 0.55,
      "circle-radius": ["interpolate", ["linear"], ["zoom"], 1, size(10, 18, 18), 6, size(22, 34, 34)],
    } });
  map.addLayer({ id: "rocket-pad-ring", type: "circle", source: "rocket-pads", filter: ["any", ["get", "next"], ["get", "selected"]],
    paint: {
      "circle-color": "transparent", "circle-stroke-color": ["case", ["get", "selected"], "#ffffff", PAD], "circle-stroke-width": 1.5,
      "circle-radius": ["interpolate", ["linear"], ["zoom"], 1, 9, 6, 16],
    } });
  map.addLayer({ id: "rocket-pad", type: "circle", source: "rocket-pads",
    paint: {
      "circle-color": ["case", ["any", ["get", "next"], ["get", "selected"]], "#ffe2b8", PAD],
      "circle-stroke-color": "#000", "circle-stroke-width": 1,
      "circle-radius": ["interpolate", ["linear"], ["zoom"], 1, size(3.5, 5, 5), 6, size(6, 8, 8)],
    } });
  map.addLayer({ id: "rocket-pad-label", type: "symbol", source: "rocket-pads", minzoom: 3,
    layout: {
      "text-field": ["get", "label"], "text-font": ["Noto Sans Bold"], "text-size": 11,
      "text-offset": [0, 1.3], "text-anchor": "top", "text-optional": true,
    },
    paint: { "text-color": "#ffe2b8", "text-halo-color": H.halo, "text-halo-width": 1.5 } });
  setRocketLayersVisible(visible);
}

export function setRocketLayersVisible(on) {
  for (const id of LAYERS) if (map.getLayer(id)) map.setLayoutProperty(id, "visibility", on ? "visible" : "none");
}

export function setPads(features) {
  map.getSource("rocket-pads")?.setData({ type: "FeatureCollection", features });
}
