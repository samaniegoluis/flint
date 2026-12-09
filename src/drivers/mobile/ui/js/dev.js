// Development only, loaded when the page has ?go=: walks the flow to a screen so the
// screenshots can show it (scripts/mobile/shots.sh). Steps, comma-separated:
//   open:<request id>  dur:<duration>  allow  hold  deny  later  next  back
// `hold` completes root's hold at once; the scripted run (flow.mjs) holds it for real.
// With ?freeze=faceid the walk's last step stops at its Face ID step.
// Pairing (with scenario=pair or paired): pair  link:<kind> (fake.js's fakeLink)
//   continue  confirm  reject  timeout  nomatch  colour:<c>  done  again  close
// A live grant (milestone 105): grant:<id> (home's machine)  stopask  stopkeep  stopyes

import { dev } from './faceid.js';
import { fakeLink } from './backend/fake.js';

// The fake computer's side, then the page asks at once instead of in a few seconds.
const desk = (what, actions) => async () => {
  globalThis.flintFakeDesk[what]();
  await actions.pairPollNow();
};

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
      pair: () => actions.pairOpen(),
      link: () => actions.pairSetLink(fakeLink(arg), true),
      continue: () => actions.pairContinue(),
      confirm: desk('confirm', actions),
      reject: desk('reject', actions),
      timeout: desk('timeout', actions),
      nomatch: () => actions.pairNoMatch(),
      colour: () => actions.pairColour(arg),
      done: () => actions.pairDone(),
      again: () => actions.pairAgain(),
      close: () => actions.pairClose(),
      grant: () => actions.grantOpen(new URLSearchParams(location.search).get('machine'), arg),
      stopask: () => actions.grantStopAsk(),
      stopkeep: () => actions.grantStopKeep(),
      stopyes: () => actions.grantStopYes(),
    }[name];
    if (!run) throw new Error(`go: unknown step ${step}`);
    // A frozen Face ID never resolves: do not wait for it.
    if (dev.freeze) run();
    else await run();
  }
}
