export const $ = (id) => document.getElementById(id);
// callsigns come from outside data, so escape anything that goes into innerHTML
export const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) =>
  ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
export const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;

export function toast(message, kind = "") {
  const el = document.createElement("div");
  el.className = `toast ${kind}`;
  el.textContent = message;
  $("toasts").append(el);
  setTimeout(() => {
    el.classList.add("leaving");
    el.addEventListener("animationend", () => el.remove(), { once: true });
    setTimeout(() => el.remove(), 500);
  }, 3200);
}

export function replay(el, ...classes) {
  el.classList.remove(...classes, "enter-left", "enter-right", "stagger");
  void el.offsetWidth; // restart the CSS animation
  el.classList.add(...classes);
}
