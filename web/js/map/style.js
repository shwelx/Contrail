// flat and graphic: solid grey land on a black sea, hairline white edges, few labels
export const H = {
  space: "#000", ocean: "#0b0b0b", land: "#1f1f1f", line: "#ffffff",
  label: "#d9d9d9", dim: "#7a7a7a", halo: "#000",
};
const name = ["coalesce", ["get", "name:en"], ["get", "name:latin"], ["get", "name"]];

export const style = {
  version: 8,
  glyphs: "https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf",
  sources: {
    omt: {
      type: "vector", url: "https://tiles.openfreemap.org/planet",
      attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> · <a href="https://openmaptiles.org/">OpenMapTiles</a>',
    },
  },
  projection: { type: "globe" },
  // space is see-through so the stars behind the map show; the built-in atmosphere is blue, so it stays off
  sky: { "sky-color": "rgba(0,0,0,0)", "horizon-color": "rgba(0,0,0,0)", "fog-color": "rgba(0,0,0,0)", "atmosphere-blend": 0 },
  layers: [
    { id: "land", type: "background", paint: { "background-color": H.land } },
    { id: "water", type: "fill", source: "omt", "source-layer": "water", paint: { "fill-color": H.ocean } },
    { id: "coast", type: "line", source: "omt", "source-layer": "water",
      paint: { "line-color": H.line, "line-opacity": 0.3, "line-width": ["interpolate", ["linear"], ["zoom"], 2, 0.4, 8, 0.9] } },
    { id: "roads", type: "line", source: "omt", "source-layer": "transportation", minzoom: 8,
      filter: ["in", ["get", "class"], ["literal", ["motorway", "trunk"]]],
      paint: { "line-color": "#333333", "line-width": ["interpolate", ["linear"], ["zoom"], 8, 0.5, 12, 1.5] } },
    { id: "regions", type: "line", source: "omt", "source-layer": "boundary", minzoom: 5,
      filter: ["all", ["==", ["get", "admin_level"], 4], ["!=", ["get", "maritime"], 1]],
      paint: { "line-color": H.line, "line-opacity": 0.07, "line-width": 0.5 } },
    { id: "borders", type: "line", source: "omt", "source-layer": "boundary",
      filter: ["all", ["==", ["get", "admin_level"], 2], ["!=", ["get", "maritime"], 1]],
      paint: { "line-color": H.line, "line-opacity": 0.16, "line-width": ["interpolate", ["linear"], ["zoom"], 2, 0.4, 10, 1] } },
    { id: "city-dots", type: "circle", source: "omt", "source-layer": "place", minzoom: 3,
      filter: ["==", ["get", "class"], "city"],
      paint: { "circle-color": "#ffffff", "circle-opacity": 0.6, "circle-radius": ["interpolate", ["linear"], ["zoom"], 3, 1, 9, 2] } },
    { id: "airports", type: "symbol", source: "omt", "source-layer": "aerodrome_label", minzoom: 8,
      filter: ["has", "iata"],
      layout: { "text-field": ["get", "iata"], "text-font": ["Noto Sans Regular"], "text-size": 10, "text-letter-spacing": 0.15 },
      paint: { "text-color": H.dim, "text-halo-color": H.halo, "text-halo-width": 1 } },
    { id: "towns", type: "symbol", source: "omt", "source-layer": "place", minzoom: 8,
      filter: ["==", ["get", "class"], "town"],
      layout: { "text-field": name, "text-font": ["Noto Sans Regular"], "text-size": 10, "text-offset": [0, 0.7], "text-anchor": "top" },
      paint: { "text-color": H.dim, "text-halo-color": H.halo, "text-halo-width": 1 } },
    { id: "cities", type: "symbol", source: "omt", "source-layer": "place", minzoom: 3,
      filter: ["==", ["get", "class"], "city"],
      layout: {
        "text-field": name, "text-font": ["Noto Sans Regular"], "text-letter-spacing": 0.04,
        "text-size": ["interpolate", ["linear"], ["zoom"], 3, 10, 9, 13],
        "text-offset": [0, 0.7], "text-anchor": "top", "symbol-sort-key": ["get", "rank"],
      },
      paint: { "text-color": H.label, "text-halo-color": H.halo, "text-halo-width": 1.2 } },
    { id: "countries", type: "symbol", source: "omt", "source-layer": "place", maxzoom: 6,
      filter: ["==", ["get", "class"], "country"],
      layout: { "text-field": ["upcase", name], "text-font": ["Noto Sans Regular"], "text-size": 10, "text-letter-spacing": 0.4, "text-max-width": 8 },
      paint: { "text-color": H.dim, "text-halo-color": H.halo, "text-halo-width": 1 } },
  ],
};
