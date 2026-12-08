import { map } from "./map.js";
import { reducedMotion } from "../core/dom.js";

// Small bits of motion that make the map feel alive:
// - at world view the globe turns slowly on its own, and stops as soon as you touch it
// - rings ripple out from the selected plane and from the next launch's pad
// - a ring appears under the plane or pad the mouse is on
// Call once the plane and rocket layers exist.

const NONE = ["==", ["get", "id"], ""];
const SPIN_DEG_PER_S = 3;
const SPIN_MAX_ZOOM = 3;
const RESUME_MS = 5000; // quiet time after the last touch before the globe turns again

function hoverRing(ringLayer, hitLayer) {
  map.on("mousemove", hitLayer, (e) => map.setFilter(ringLayer, ["==", ["get", "id"], e.features[0].properties.id]));
  map.on("mouseleave", hitLayer, () => map.setFilter(ringLayer, NONE));
}

export function startLively() {
  hoverRing("plane-hover", "planes");
  hoverRing("rocket-pad-hover", "rocket-pad-glow");
  if (reducedMotion) return;

  let quietSince = 0; // 0 = the user hasn't touched the map yet
  let touching = false;
  const poke = () => { quietSince = performance.now(); };
  for (const ev of ["mousedown", "touchstart", "wheel", "dragstart", "drag"]) map.on(ev, poke);
  map.on("mousedown", () => { touching = true; });
  map.on("touchstart", () => { touching = true; });
  addEventListener("mouseup", () => { touching = false; poke(); });
  addEventListener("touchend", () => { touching = false; poke(); });

  let last = performance.now(), lastPulse = 0;
  function frame(now) {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;

    // isMoving() is true during drags and fly-tos, so the spin never fights them
    const quiet = !touching && now - quietSince > RESUME_MS;
    if (quiet && !document.hidden && map.getZoom() < SPIN_MAX_ZOOM && !map.isMoving()) {
      const c = map.getCenter();
      map.setCenter([c.lng + SPIN_DEG_PER_S * dt, c.lat]);
    }

    // ripples, at ~30 fps: grow outward while fading
    if (now - lastPulse > 33) {
      lastPulse = now;
      const t = (now % 1800) / 1800;
      const fade = 0.8 * (1 - t);
      const z = map.getZoom();
      if (map.getLayer("selected-pulse") && map.getLayoutProperty("selected-pulse", "visibility") !== "none") {
        map.setPaintProperty("selected-pulse", "circle-radius", 20 + t * 26);
        map.setPaintProperty("selected-pulse", "circle-stroke-opacity", fade);
      }
      if (map.getLayer("rocket-pad-pulse") && map.getLayoutProperty("rocket-pad-pulse", "visibility") !== "none") {
        const base = z < 6 ? 8 + z * 1.5 : 17;
        map.setPaintProperty("rocket-pad-pulse", "circle-radius", base + t * base * 2.2);
        map.setPaintProperty("rocket-pad-pulse", "circle-stroke-opacity", fade);
      }
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
