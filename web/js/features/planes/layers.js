import { map, empty } from "../../map/map.js";
import { H } from "../../map/style.js";
import { PLANE, planeImage } from "./icons.js";

// Plane images, sources and layers. Call once the base map has loaded.
export function addPlaneLayers() {
  for (const [id, scheme] of Object.entries(PLANE.schemes)) {
    const { image, pixelRatio } = planeImage(scheme);
    map.addImage(id, image, { pixelRatio });
  }
  map.addSource("planes", { type: "geojson", data: empty });
  map.addSource("trail", { type: "geojson", data: empty });
  map.addSource("contrails", { type: "geojson", data: empty, lineMetrics: true });

  map.addLayer({ id: "trail", type: "line", source: "trail",
    layout: { "line-cap": "round", "line-join": "round" },
    paint: { "line-color": "#7cbcff", "line-width": 2.5, "line-opacity": 0.85, "line-dasharray": [0.5, 2] } });
  // line-gradient can't depend on feature data, hence one layer per colour
  for (const [id, rgb, watched] of [["contrails", "229, 231, 235", false], ["contrails-watch", "59, 158, 255", true]]) {
    map.addLayer({ id, type: "line", source: "contrails", filter: ["==", ["get", "watched"], watched],
      layout: { "line-cap": "round" },
      paint: {
        "line-width": ["interpolate", ["linear"], ["zoom"], 3, 2, 8, 4.5],
        "line-blur": ["interpolate", ["linear"], ["zoom"], 3, 1, 8, 2.5],
        "line-gradient": ["interpolate", ["linear"], ["line-progress"], 0, `rgba(${rgb}, 0)`, 0.5, `rgba(${rgb}, .35)`, 1, `rgba(${rgb}, .95)`],
      } });
  }
  map.addLayer({ id: "plane-glow", type: "circle", source: "planes", filter: ["!", ["get", "ground"]],
    paint: {
      "circle-color": ["case", ["get", "watched"], "#3b9eff", "#2563eb"], "circle-blur": 1, "circle-opacity": 0.35,
      "circle-radius": ["interpolate", ["linear"], ["zoom"], 2, 4, 8, 12],
    } });
  map.addLayer({ id: "selected-ring", type: "circle", source: "planes", filter: ["==", ["get", "selected"], true],
    paint: { "circle-radius": 20, "circle-color": "#7cbcff", "circle-opacity": 0.1, "circle-stroke-color": "#7cbcff", "circle-stroke-width": 1.5 } });
  map.addLayer({ id: "planes", type: "symbol", source: "planes",
    layout: {
      "icon-image": ["get", "icon"],
      "icon-size": ["interpolate", ["linear"], ["zoom"],
        3, ["case", ["get", "selected"], 0.65, ["get", "watched"], 0.5, ["get", "ground"], 0.3, 0.4],
        6, ["case", ["get", "selected"], 1.15, ["get", "watched"], 1, ["get", "ground"], 0.65, 0.85],
        10, ["case", ["get", "selected"], 1.4, ["get", "watched"], 1.25, ["get", "ground"], 0.85, 1.1]],
      "icon-rotate": ["get", "heading"],
      "icon-rotation-alignment": "map",
      "icon-allow-overlap": true, "icon-ignore-placement": true,
      "symbol-sort-key": ["case", ["get", "selected"], 3, ["get", "watched"], 2, ["get", "ground"], 0, 1],
    } });
  map.addLayer({ id: "plane-labels", type: "symbol", source: "planes", minzoom: 7.5,
    layout: {
      "text-field": ["get", "label"], "text-font": ["Noto Sans Bold"], "text-size": 11,
      "text-offset": [0, 1.5], "text-anchor": "top", "text-optional": true,
    },
    paint: { "text-color": "#e5e7eb", "text-halo-color": H.halo, "text-halo-width": 1.5 } });
}

const LAYERS = ["trail", "contrails", "contrails-watch", "plane-glow", "selected-ring", "planes", "plane-labels"];
export function setPlaneLayersVisible(on) {
  for (const id of LAYERS) if (map.getLayer(id)) map.setLayoutProperty(id, "visibility", on ? "visible" : "none");
}
