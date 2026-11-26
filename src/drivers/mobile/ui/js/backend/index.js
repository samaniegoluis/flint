// Which backend the page talks to. Spec 1: always the fake. Spec 2 adds rpc.js (the
// ext:webui bindings) and picks it when the page runs inside the app; the fake stays
// for the browser, where the screenshots and the scripted flow run.

import { CALLS } from './contract.js';
import { createFake } from './fake.js';

export const backend = createFake(new URLSearchParams(location.search).get('scenario') ?? 'flow');

for (const name of CALLS) {
  if (typeof backend[name] !== 'function') throw new Error(`backend: missing ${name}()`);
}
