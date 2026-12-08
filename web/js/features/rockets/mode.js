import { reducedMotion } from "../../core/dom.js";
import { map } from "../../map/map.js";
import { startRockets, stopRockets } from "./ui.js";
import { setRocketLayersVisible } from "./layers.js";

export const rocketsMode = {
  enter() {
    setRocketLayersVisible(true);
    // launch sites are spread over the world: step back so they're in view
    if (map.getZoom() > 3) map.easeTo({ zoom: 1.8, duration: reducedMotion ? 0 : 1200 });
    startRockets();
  },
  leave() {
    stopRockets();
    setRocketLayersVisible(false);
  },
};
