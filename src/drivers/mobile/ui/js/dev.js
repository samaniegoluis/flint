// Development only, loaded when the page has ?go=: walks the flow to a screen so the
// screenshots can show it (scripts/mobile/shots.sh). Steps, comma-separated:
//   open:<request id>  dur:<duration>  allow  hold  deny  later  next  back
// `hold` completes root's hold at once; the scripted run (flow.mjs) holds it for real.
// With ?freeze=faceid the walk's last step stops at its Face ID step.

import { dev } from './faceid.js';

export async function go(spec, actions) {
  const steps = spec.split(',').filter(Boolean);
  const freeze = new URLSearchParams(location.search).get('freeze') === 'faceid';
  for (const [i, step] of steps.entries()) {
    if (freeze && i === steps.length - 1) dev.freeze = true;
    const [name, arg] = step.split(':');
    const run = {
      open: () => actions.open(arg),
      dur: () => actions.choose(arg),
      allow: () => actions.allow(),
      hold: () => actions.held(),
      deny: () => actions.deny(),
      later: () => actions.later(),
      next: () => actions.next(),
      back: () => actions.back(),
    }[name];
    if (!run) throw new Error(`go: unknown step ${step}`);
    // A frozen Face ID never resolves: do not wait for it.
    if (dev.freeze) run();
    else await run();
  }
}
