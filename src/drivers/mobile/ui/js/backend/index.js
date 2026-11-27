// Which backend the page talks to. In the browser: the fake. Inside the app every call
// goes to the core over ext:webui's bridge (`window.backend.<name>`): rpc.js for the
// contract (milestone 9), `version()` and `ready()` here.
// `checkMode()` and `note()` are the app's check modes, not the contract: in the touch
// check (milestone 8) the page notes its screens for scripts/mobile/touch.py.

import { CALLS } from './contract.js';
import { createFake } from './fake.js';
import { createRpc } from './rpc.js';

const core = typeof window.backend === 'object' && window.backend ? window.backend : null;

// A bind_raw handler's answer arrives parsed by the bridge; accept a JSON string too.
const parsed = (v) => (typeof v === 'string' ? JSON.parse(v) : v);

let info = null;
const appInfo = async () => (info ??= parsed(await core.app_version({})));

export const backend = core
  ? {
    ...createRpc(core),
    async version() { return (await appInfo()).version; },
    async language() { return (await appInfo()).language ?? null; },
    async ready(language) { await core.page_ready({ language }); },
  }
  : createFake(new URLSearchParams(location.search).get('scenario') ?? 'flow');

for (const name of CALLS) {
  if (typeof backend[name] !== 'function') throw new Error(`backend: missing ${name}()`);
}

/** The check mode the app was launched in ("" in the browser or a normal launch). */
export async function checkMode() {
  return core ? ((await appInfo()).check ?? '') : '';
}

/** A line for the app's console (`flint-mobile: touch <text>`), in the touch check. */
export function note(text) {
  core?.page_note({ text });
}
