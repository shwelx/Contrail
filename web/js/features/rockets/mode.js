import { startRockets, stopRockets } from "./ui.js";

export const rocketsMode = {
  enter: startRockets,
  leave: stopRockets,
};
