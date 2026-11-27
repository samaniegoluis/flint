// Which backend the page talks to. In the browser: the fake. Inside the app (milestone
// 5) the data is still the fake's, but `version()` and `ready()` go to the core over
// ext:webui's bridge (`window.backend.<name>`); milestone 9's rpc.js takes every call.
// `checkMode()` and `note()` are the app's check modes, not the contract: in the touch
// check (milestone 8) the page notes its screens for scripts/mobile/touch.py.

import { CALLS } from './contract.js';
import { createFake } from './fake.js';

const fake = createFake(new URLSearchParams(location.search).get('scenario') ?? 'flow');
const core = typeof window.backend === 'object' && window.backend ? window.backend : null;

// A bind_raw handler's answer arrives parsed by the bridge; accept a JSON string too.
const parsed = (v) => (typeof v === 'string' ? JSON.parse(v) : v);

let info = null;
const appInfo = async () => (info ??= parsed(await core.app_version({})));

export const backend = core
  ? {
    ...fake,
    async version() { return (await appInfo()).version; },
    async ready() { await core.page_ready({}); },
  }
  : fake;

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
