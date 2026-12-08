import { reducedMotion } from "./core/dom.js";
import { registerMode, setMode } from "./core/modes.js";
import { map, mapLoaded, padding, openedWithView } from "./map/map.js";
import { addPlaneLayers } from "./features/planes/layers.js";
import { BBOX } from "./features/planes/data.js";
import { wirePlaneMap, renderFlights, renderStatus } from "./features/planes/ui.js";
import "./features/watchlist/ui.js";
import { addNearLayers } from "./features/near/near.js";
import { planesMode } from "./features/planes/mode.js";
import "./ui/auth.js";
import "./ui/cities.js";

mapLoaded.then(() => {
  if (!openedWithView) setTimeout(() => map.fitBounds(BBOX, { padding: padding(), duration: reducedMotion ? 0 : 3500, essential: true }), 400);
  addNearLayers();
  addPlaneLayers();
  wirePlaneMap();
});

registerMode("planes", planesMode);
setMode("planes");

renderFlights();
renderStatus();
