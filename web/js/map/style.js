export const H = {
  space: "#000510", ocean: "#010812", land: "#06172e", cyan: "#4aa8ff", glow: "#1aa8ff",
  label: "#dbeaff", dim: "#8fbfd6", halo: "#020a18",
};
const name = ["coalesce", ["get", "name:en"], ["get", "name:latin"], ["get", "name"]];

function graticule(step = 15) {
  const lines = [];
  for (let lon = -180; lon < 180; lon += step) {
    lines.push(Array.from({ length: 35 }, (_, i) => [lon, -85 + i * 5]));
  }
  // parallels are curves on the globe, and the map joins points with straight
  // lines, so they need a point every degree or they show visible corners
  for (let lat = -75; lat <= 75; lat += step) {
    lines.push(Array.from({ length: 361 }, (_, i) => [-180 + i, lat]));
  }
  return { type: "Feature", geometry: { type: "MultiLineString", coordinates: lines }, properties: {} };
}

export const style = {
  version: 8,
  glyphs: "https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf",
  sources: {
    omt: {
      type: "vector", url: "https://tiles.openfreemap.org/planet",
      attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> · <a href="https://openmaptiles.org/">OpenMapTiles</a>',
    },
    dem: {
      type: "raster-dem", encoding: "terrarium", tileSize: 256, maxzoom: 12,
      tiles: ["https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png"],
    },
    grid: { type: "geojson", data: graticule() },
  },
  projection: { type: "globe" },
  sky: {
    "sky-color": H.space, "horizon-color": H.glow, "fog-color": "#0b3d6e",
    "atmosphere-blend": ["interpolate", ["linear"], ["zoom"], 0, 1, 5, 1, 7, 0],
  },
  layers: [
    { id: "land", type: "background", paint: { "background-color": H.land } },
    { id: "relief", type: "hillshade", source: "dem", minzoom: 3,
      paint: {
        "hillshade-shadow-color": "#000814", "hillshade-highlight-color": "#3b9eff", "hillshade-accent-color": "#000814",
        "hillshade-exaggeration": ["interpolate", ["linear"], ["zoom"], 3, 0.25, 8, 0.4],
      } },
    // a dot pattern over everything; the ocean drawn next hides it, leaving dotted land
    { id: "land-dots", type: "background",
      paint: { "background-pattern": "dots", "background-opacity": ["interpolate", ["linear"], ["zoom"], 2, 0.85, 3.5, 0.6, 5, 0] } },
    { id: "water", type: "fill", source: "omt", "source-layer": "water", paint: { "fill-color": H.ocean } },
    { id: "grid", type: "line", source: "grid",
      paint: { "line-color": H.cyan, "line-opacity": 0.16, "line-width": 0.6 } },
    { id: "coast-glow", type: "line", source: "omt", "source-layer": "water",
      filter: ["==", ["get", "class"], "ocean"],
      paint: { "line-color": H.glow, "line-opacity": 0.45, "line-width": 5, "line-blur": 5 } },
    { id: "coast", type: "line", source: "omt", "source-layer": "water",
      paint: { "line-color": H.cyan, "line-opacity": 0.85, "line-width": ["interpolate", ["linear"], ["zoom"], 2, 0.5, 8, 1.2] } },
    { id: "rivers", type: "line", source: "omt", "source-layer": "waterway", filter: ["==", ["get", "class"], "river"],
      paint: { "line-color": H.glow, "line-opacity": 0.5, "line-width": ["interpolate", ["linear"], ["zoom"], 6, 0.6, 10, 1.5] } },
    { id: "roads", type: "line", source: "omt", "source-layer": "transportation", minzoom: 6,
      filter: ["in", ["get", "class"], ["literal", ["motorway", "trunk", "primary"]]],
      paint: { "line-color": "#1d5f8a", "line-opacity": 0.7, "line-width": ["interpolate", ["linear"], ["zoom"], 6, 0.5, 11, 1.8] } },
    { id: "regions", type: "line", source: "omt", "source-layer": "boundary",
      filter: ["all", ["==", ["get", "admin_level"], 4], ["!=", ["get", "maritime"], 1]], minzoom: 6,
      paint: { "line-color": H.cyan, "line-opacity": 0.2, "line-width": 0.6, "line-dasharray": [3, 3] } },
    { id: "borders", type: "line", source: "omt", "source-layer": "boundary",
      filter: ["all", ["==", ["get", "admin_level"], 2], ["!=", ["get", "maritime"], 1]],
      paint: { "line-color": H.cyan, "line-opacity": 0.5, "line-width": ["interpolate", ["linear"], ["zoom"], 3, 0.5, 10, 1.3] } },
    { id: "city-glow", type: "circle", source: "omt", "source-layer": "place",
      filter: ["in", ["get", "class"], ["literal", ["city", "town"]]],
      paint: {
        "circle-color": H.glow, "circle-blur": 1, "circle-opacity": 0.35,
        "circle-radius": ["interpolate", ["linear"], ["zoom"], 2, 3, 8, 10],
      } },
    { id: "city-lights", type: "circle", source: "omt", "source-layer": "place",
      filter: ["in", ["get", "class"], ["literal", ["city", "town"]]],
      paint: {
        "circle-color": "#cfe6ff", "circle-blur": 0.4,
        "circle-radius": ["interpolate", ["linear"], ["zoom"], 2, 0.8, 8, 2.2],
      } },
    { id: "sea-names", type: "symbol", source: "omt", "source-layer": "water_name",
      layout: { "text-field": name, "text-font": ["Noto Sans Italic"], "text-size": 12, "text-letter-spacing": 0.2 },
      paint: { "text-color": "#2f8fc0" } },
    { id: "airports", type: "symbol", source: "omt", "source-layer": "aerodrome_label", minzoom: 7,
      filter: ["has", "iata"],
      layout: { "text-field": ["concat", "✈ ", ["get", "iata"]], "text-font": ["Noto Sans Bold"], "text-size": 11, "text-offset": [0, 0.9] },
      paint: { "text-color": "#9ca3af", "text-halo-color": H.halo, "text-halo-width": 1.2 } },
    { id: "towns", type: "symbol", source: "omt", "source-layer": "place", minzoom: 7,
      filter: ["==", ["get", "class"], "town"],
      layout: { "text-field": name, "text-font": ["Noto Sans Regular"], "text-size": 11, "text-offset": [0, 0.8], "text-anchor": "top" },
      paint: { "text-color": H.dim, "text-halo-color": H.halo, "text-halo-width": 1.2 } },
    { id: "cities", type: "symbol", source: "omt", "source-layer": "place",
      filter: ["==", ["get", "class"], "city"],
      layout: {
        "text-field": name, "text-font": ["Noto Sans Regular"], "text-letter-spacing": 0.05,
        "text-size": ["interpolate", ["linear"], ["zoom"], 4, 11, 9, 13],
        "text-offset": [0, 0.8], "text-anchor": "top", "symbol-sort-key": ["get", "rank"],
      },
      paint: { "text-color": H.label, "text-halo-color": H.halo, "text-halo-width": 1.4 } },
    { id: "countries", type: "symbol", source: "omt", "source-layer": "place",
      filter: ["==", ["get", "class"], "country"], maxzoom: 8,
      layout: { "text-field": ["upcase", name], "text-font": ["Noto Sans Regular"], "text-size": 11, "text-letter-spacing": 0.35 },
      paint: { "text-color": "#6cb6ff", "text-opacity": 0.85, "text-halo-color": H.halo, "text-halo-width": 1.2 } },
  ],
};

export function dotsImage() {
  const size = 8, px = 2;
  const c = document.createElement("canvas");
  c.width = c.height = size * px;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#4aa8ff";
  ctx.beginPath();
  ctx.arc((size * px) / 2, (size * px) / 2, 1.1 * px, 0, Math.PI * 2);
  ctx.fill();
  return { image: ctx.getImageData(0, 0, c.width, c.height), pixelRatio: px };
}
