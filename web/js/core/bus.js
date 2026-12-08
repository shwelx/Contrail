// A tiny event bus, so modules can announce changes without importing each other.
const handlers = new Map();
export function on(event, fn) {
  if (!handlers.has(event)) handlers.set(event, []);
  handlers.get(event).push(fn);
}
export function emit(event, ...args) {
  for (const fn of handlers.get(event) ?? []) fn(...args);
}

// Any number of "changed" in one frame become a single "render" on the next.
let queued = false;
on("changed", () => {
  if (queued) return;
  queued = true;
  requestAnimationFrame(() => { queued = false; emit("render"); });
});
