import { emit } from "./bus.js";

// Modes (planes now, rockets later) each own their data, map layers and panel parts.
// Elements marked data-mode="<id>" only show while that mode is on.
const modes = new Map();
export let currentMode = null;

export function registerMode(id, mode) { modes.set(id, mode); }

// The first mode is already running when its modules load, so it isn't entered.
export function setMode(id) {
  if (id === currentMode || !modes.has(id)) return;
  const prev = currentMode;
  if (prev) modes.get(prev).leave();
  currentMode = id;
  document.querySelectorAll("[data-mode]").forEach((el) => { el.hidden = el.dataset.mode !== id; });
  if (prev) modes.get(id).enter();
  emit("mode", id);
}
