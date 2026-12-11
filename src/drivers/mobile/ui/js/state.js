// The page's state: one object, changed only through set(), with listeners that
// re-render. Views read it and never call the backend themselves.

const listeners = new Set();

export const state = {
  machines: [],
  selected: null, // machine id shown on home
  detail: null,   // the selected machine's pending, grants and recent
  queue: [],      // every machine's pending requests, in the order they were asked
  // What is on top of home: null, or
  //   { name: 'ticket', request, duration, phase: 'choose'|'faceid', hold: 0..1 }
  //   { name: 'result', allow, request, grant, duration, line, at }
  screen: null,
  later: new Set(), // request ids left with Later (B3.6's note under the pane)
  toast: null,      // { machine, requestId, expiresAt, until }
  notice: null,     // a refused answer's words (milestone 10): { text, until }
  version: null,    // the app's version, from the core; null in the browser
  // Pairing (B1.1p–B1.2x), drawn over home; null when not pairing, else
  //   { step: 'paste', index, link, error: {code, host}|null, busy }
  //   { step: 'code'|'paired', index, pairing, code, host, colour, expires, machine, name, os }
  //   { step: 'ended', ..., reason: 'nomatch'|'timeout'|'phone' }
  // `link` holds the pasted link, the pairing's secret, only while the paste screen shows.
  pair: null,
  // Milestone 107: the tab #app shows ('home' or 'log'), and the log tab's query and
  // page: { machine, period, from, to, hosts, callers, outcomes, grant, phase, page, more }.
  // Over it, `screen` may be { name: 'query', machine, draft } (B5.2) or
  // { name: 'event', machine, line, live } (B5.3). A grant's or a result's screen holds
  // its live view: `liveId` and `live` = { loaded, fresh, earlier, total, more }.
  tab: 'home',
  log: null,
  pairings: [],  // the pairings' rows (B5.4 names the server), read as the log opens
  // Milestone 108: tab 'settings' (B8.2); over it `screen` may be
  // { name: 'machinePage', machine, phase: 'view'|'confirm'|'unpairing', last } (B8.4) or
  // { name: 'language' } (B8.5). `language` is the core's { setting, language, system }.
  language: null,
};

export function set(patch) {
  Object.assign(state, patch);
  listeners.forEach((fn) => fn(state));
}

export function subscribe(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
