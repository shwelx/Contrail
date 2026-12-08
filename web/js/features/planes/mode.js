import { emit } from "../../core/bus.js";
import { setActive } from "./store.js";
import { resumeData } from "./data.js";
import { setPlaneLayersVisible } from "./layers.js";
import { setNearLayersVisible } from "../near/near.js";

export const planesMode = {
  enter() {
    setActive(true);
    setPlaneLayersVisible(true);
    setNearLayersVisible(true);
    resumeData();
    emit("changed");
  },
  leave() {
    emit("deselect");
    setActive(false);
    setPlaneLayersVisible(false);
    setNearLayersVisible(false);
  },
};
