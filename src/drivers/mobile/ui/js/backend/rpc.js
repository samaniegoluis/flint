// contract.js inside the app: every call goes to the core over ext:webui's bridge
// (`window.backend.mobile_*`, src/drivers/mobile/main.cf), and the core's events arrive
// as `mobile:event` (window.runtime.EventsOn). No logic: the core answers in the
// contract's shapes. The fake (fake.js) stays for the browser.
//
// An allow is signed by the core behind the system's Face ID prompt, inside answer():
// `signsWithFaceId` tells the page not to fake the step (faceid.js). A refused answer
// rejects with its code alone: 'cancelled' (Face ID), or the desktop's (closed, expired,
// desk_only, no_password, periods_off, bad_duration, not_allowed, bad_signature, locked).

// A handler's answer arrives parsed by the bridge; accept a JSON string too.
const parsed = (v) => (typeof v === 'string' ? JSON.parse(v) : v);

// The rejection's text, whatever wraps it ("Error: closed", {message: "closed"}).
function codeOf(err) {
  const text = String(err?.message ?? err ?? '');
  return text.replace(/^(Error|RPC error):\s*/i, '').trim();
}

export function createRpc(core) {
  const listeners = new Set();
  window.runtime?.EventsOn?.('mobile:event', (data) => {
    const ev = parsed(data);
    const out = ev.type === 'ran'
      ? { type: 'ran', machine: ev.machine, requestId: ev.requestId, line: ev.line }
      : ev.type === 'line'
        ? { type: 'line', machine: ev.machine, live: ev.live, line: ev.line }
        : { type: 'changed' };
    listeners.forEach((fn) => fn(out));
  });

  return {
    signsWithFaceId: true,
    async machines() { return parsed(await core.mobile_machines({})); },
    async machine(id) { return parsed(await core.mobile_machine({ id })); },
    async pending() { return parsed(await core.mobile_pending({})); },
    async request(id) { return parsed(await core.mobile_request({ id })); },
    async answer(id, a) {
      try {
        return parsed(await core.mobile_answer({ id, allow: !!a.allow, duration: a.duration ?? '' }));
      } catch (err) {
        throw new Error(codeOf(err));
      }
    },
    async stop(machine, grant) {
      try {
        await core.mobile_stop({ machine, grant });
      } catch (err) {
        throw new Error(codeOf(err));
      }
    },
    // The log (milestone 107): a refusal rejects with its code (unreachable, no_answer).
    async log(machine, query) {
      try {
        return parsed(await core.mobile_log({ machine, query }));
      } catch (err) {
        throw new Error(codeOf(err));
      }
    },
    async live(machine, { grant = '', request = '' } = {}) {
      try {
        return parsed(await core.mobile_live({ machine, grant, request }));
      } catch (err) {
        throw new Error(codeOf(err));
      }
    },
    async liveStop(machine) { await core.mobile_live_stop({ machine, grant: '', request: '' }); },
    // Pairing: a refusal rejects with its code (contract.js's PairPoll).
    async pairBegin(link) {
      try {
        return parsed(await core.mobile_pair_begin({ link }));
      } catch (err) {
        throw new Error(codeOf(err));
      }
    },
    async pairPoll(pairing) {
      try {
        return parsed(await core.mobile_pair_poll({ pairing })).state;
      } catch (err) {
        throw new Error(codeOf(err));
      }
    },
    async pairCancel(pairing) { await core.mobile_pair_cancel({ pairing }); },
    async pairColour(pairing, colour) { await core.mobile_pair_colour({ pairing, colour }); },
    async pairings() { return parsed(await core.mobile_pairings({})); },
    // Milestone 108: B8.4's unpair, B8.5's language.
    async unpair(machine) {
      try {
        await core.mobile_unpair({ machine });
      } catch (err) {
        throw new Error(codeOf(err));
      }
    },
    async languageGet() { return parsed(await core.mobile_language({})); },
    async setLanguage(language) { return parsed(await core.mobile_language_set({ language })); },
    onEvent(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    now: () => Date.now(),
  };
}
