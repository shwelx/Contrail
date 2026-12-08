import { reducedMotion } from "./core/dom.js";
import { registerMode, setMode, currentMode } from "./core/modes.js";
import { map, mapLoaded, padding, openedWithView } from "./map/map.js";
import { startLively } from "./map/lively.js";
import { startStars } from "./map/stars.js";
import { addPlaneLayers, setPlaneLayersVisible } from "./features/planes/layers.js";
import { BBOX } from "./features/planes/data.js";
import { wirePlaneMap, renderFlights, renderStatus } from "./features/planes/ui.js";
import "./features/watchlist/ui.js";
import { addNearLayers, setNearLayersVisible } from "./features/near/near.js";
import { planesMode } from "./features/planes/mode.js";
import { rocketsMode } from "./features/rockets/mode.js";
import { addRocketLayers } from "./features/rockets/layers.js";
import { wireRocketMap } from "./features/rockets/ui.js";
import "./ui/auth.js";
import "./ui/cities.js";

mapLoaded.then(() => {
  // the first view: New York for planes; rockets keeps the world view
  if (!openedWithView && currentMode === "planes") setTimeout(() => map.fitBounds(BBOX, { padding: padding(), duration: reducedMotion ? 0 : 3500, essential: true }), 400);
  addNearLayers();
  addPlaneLayers();
  addRocketLayers(currentMode === "rockets");
  // the mode may have switched before the map loaded
  setPlaneLayersVisible(currentMode === "planes");
  setNearLayersVisible(currentMode === "planes");
  wirePlaneMap();
  wireRocketMap();
  startLively();
  startStars(document.getElementById("space"), { still: reducedMotion });
});

registerMode("planes", planesMode);
registerMode("rockets", rocketsMode);
// planes starts running as its modules load; switch if the link asks for rockets
// (app.html?mode=rockets) or rockets was open last time
const saved = (() => { try { return localStorage.getItem("mode"); } catch { return null; } })();
const asked = new URLSearchParams(location.search).get("mode");
setMode("planes");
const start = asked || saved;
if (start && start !== "planes") setMode(start);

renderFlights();
renderStatus();
