// A tiny event bus, so modules can announce changes without importing each other.
const handlers = new Map();
export function on(event, fn) {
  if (!handlers.has(event)) handlers.set(event, []);
  handlers.get(event).push(fn);
}
export function emit(event, ...args) {
  for (const fn of handlers.get(event) ?? []) fn(...args);
}
