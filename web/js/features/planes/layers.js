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
    paint: { "line-color": "#ffffff", "line-width": 2, "line-opacity": 0.7, "line-dasharray": [0.5, 2] } });
  // line-gradient can't depend on feature data, hence one layer per colour
  for (const [id, rgb, watched] of [["contrails", "200, 200, 200", false], ["contrails-watch", "255, 255, 255", true]]) {
    map.addLayer({ id, type: "line", source: "contrails", filter: ["==", ["get", "watched"], watched],
      layout: { "line-cap": "round" },
      paint: {
        "line-width": ["interpolate", ["linear"], ["zoom"], 3, 2, 8, 4.5],
        "line-blur": ["interpolate", ["linear"], ["zoom"], 3, 1, 8, 2.5],
        "line-gradient": ["interpolate", ["linear"], ["line-progress"], 0, `rgba(${rgb}, 0)`, 0.5, `rgba(${rgb}, .35)`, 1, `rgba(${rgb}, .95)`],
      } });
  }
  // planes on your list get a thin white ring instead of a colour
  map.addLayer({ id: "watch-ring", type: "circle", source: "planes", filter: ["all", ["get", "watched"], ["!", ["get", "selected"]]],
    paint: {
      "circle-color": "transparent", "circle-stroke-color": "#ffffff", "circle-stroke-width": 1, "circle-stroke-opacity": 0.6,
      "circle-radius": ["interpolate", ["linear"], ["zoom"], 3, 8, 8, 16],
    } });
  map.addLayer({ id: "selected-ring", type: "circle", source: "planes", filter: ["==", ["get", "selected"], true],
    paint: { "circle-radius": 20, "circle-color": "transparent", "circle-stroke-color": "#ffffff", "circle-stroke-width": 1.5 } });
  // ring under the plane the mouse is on (filter set in map/lively.js), and a ring
  // that keeps rippling out from the selected plane (radius animated there too)
  map.addLayer({ id: "plane-hover", type: "circle", source: "planes", filter: ["==", ["get", "id"], ""],
    paint: { "circle-radius": 16, "circle-color": "rgba(255,255,255,0.06)", "circle-stroke-color": "#ffffff", "circle-stroke-width": 1.5 } });
  map.addLayer({ id: "selected-pulse", type: "circle", source: "planes", filter: ["==", ["get", "selected"], true],
    paint: { "circle-radius": 20, "circle-color": "transparent", "circle-stroke-color": "#ffffff", "circle-stroke-width": 1, "circle-stroke-opacity": 0 } });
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
    paint: { "text-color": H.label, "text-halo-color": H.halo, "text-halo-width": 1.5 } });
}

const LAYERS = ["trail", "contrails", "contrails-watch", "watch-ring", "selected-ring", "plane-hover", "selected-pulse", "planes", "plane-labels"];
export function setPlaneLayersVisible(on) {
  for (const id of LAYERS) if (map.getLayer(id)) map.setLayoutProperty(id, "visibility", on ? "visible" : "none");
}
