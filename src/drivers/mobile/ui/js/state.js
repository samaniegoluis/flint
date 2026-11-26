// The page's state: one object, changed only through set(), with listeners that
// re-render. Views read it and never call the backend themselves.

const listeners = new Set();

export const state = {
  machines: [],
  selected: null, // machine id
  detail: null,   // the selected machine's pending, grants and recent
};

export function set(patch) {
  Object.assign(state, patch);
  listeners.forEach((fn) => fn(state));
}

export function subscribe(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
